import { Email } from '../../domain/email.js'
import {
  InvalidCredentialsError,
  AccountDisabledError,
  EmailNotVerifiedError,
} from '../../domain/errors.js'
import type { UserRepositoryPort } from '../ports/outbound/user-repository.port.js'
import type { PasswordHasherPort } from '../ports/outbound/password-hasher.port.js'
import type { TokenIssuerPort } from '../ports/outbound/token-issuer.port.js'
import type { ClockPort } from '../ports/outbound/clock.port.js'
import type { LoginInput, LoginOutput } from '../ports/inbound/auth-facade.js'

/**
 * A pre-computed dummy hash used when the user is not found.
 * This prevents account enumeration via timing differences.
 * The constant is a bcryptjs hash of "dummy" with cost 12.
 */
const DUMMY_HASH = '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/lewdBdXIG/BpfIbDa'

export interface LoginUserPorts<TProfile = Record<string, unknown>> {
  userRepository: UserRepositoryPort<TProfile>
  passwordHasher: PasswordHasherPort
  tokenIssuer: TokenIssuerPort
  clock: ClockPort
}

export interface LoginUserConfig {
  tokenExpiresInSeconds?: number
  /** When true, reject users whose email is not verified. Default: false. */
  requireVerifiedEmail?: boolean
}

export class LoginUser<TProfile = Record<string, unknown>> {
  private readonly userRepository: UserRepositoryPort<TProfile>
  private readonly passwordHasher: PasswordHasherPort
  private readonly tokenIssuer: TokenIssuerPort
  private readonly clock: ClockPort
  private readonly tokenExpiresInSeconds: number | undefined
  private readonly requireVerifiedEmail: boolean

  constructor(ports: LoginUserPorts<TProfile>, config: LoginUserConfig = {}) {
    this.userRepository = ports.userRepository
    this.passwordHasher = ports.passwordHasher
    this.tokenIssuer = ports.tokenIssuer
    this.clock = ports.clock
    this.tokenExpiresInSeconds = config.tokenExpiresInSeconds
    this.requireVerifiedEmail = config.requireVerifiedEmail ?? false
  }

  async execute(input: LoginInput): Promise<LoginOutput<TProfile>> {
    const email = Email.create(input.email)
    const user = await this.userRepository.findByEmail(email)

    if (user === undefined) {
      // Run comparison against dummy hash to prevent timing-based enumeration
      await this.passwordHasher.compare(input.password, DUMMY_HASH)
      throw new InvalidCredentialsError()
    }

    const isMatch = await this.passwordHasher.compare(input.password, user.passwordHash)
    if (!isMatch) {
      throw new InvalidCredentialsError()
    }

    // Account-state checks happen ONLY after a correct password, so existence
    // is revealed only to a caller who already authenticated successfully.
    if (user.status !== 'active') {
      throw new AccountDisabledError()
    }

    if (this.requireVerifiedEmail && !user.emailVerified) {
      throw new EmailNotVerifiedError()
    }

    const loggedIn = user.recordLogin(this.clock.now())
    await this.userRepository.save(loggedIn)

    const principal = {
      userId: loggedIn.id,
      email: loggedIn.email.value,
      roles: [...loggedIn.roles],
    }
    const token = await this.tokenIssuer.issue(principal, {
      expiresInSeconds: this.tokenExpiresInSeconds,
    })

    return {
      token,
      user: loggedIn.toPublic(),
    }
  }
}
