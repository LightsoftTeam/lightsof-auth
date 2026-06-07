import { Email } from '../../domain/email.js'
import type { UserRepositoryPort } from '../ports/outbound/user-repository.port.js'
import type { PasswordHasherPort } from '../ports/outbound/password-hasher.port.js'
import type { EmailSenderPort } from '../ports/outbound/email-sender.port.js'
import type { ResetTokenRepositoryPort } from '../ports/outbound/reset-token-repository.port.js'
import type { IdGeneratorPort } from '../ports/outbound/id-generator.port.js'
import type { ClockPort } from '../ports/outbound/clock.port.js'
import type { RequestPasswordResetInput } from '../ports/inbound/auth-facade.js'

const RESET_TOKEN_TTL_SECONDS = 3600 // 1 hour

export interface RequestPasswordResetPorts<TProfile = Record<string, unknown>> {
  userRepository: UserRepositoryPort<TProfile>
  passwordHasher: PasswordHasherPort
  resetTokenRepository: ResetTokenRepositoryPort
  emailSender: EmailSenderPort
  idGenerator: IdGeneratorPort
  clock: ClockPort
}

export class RequestPasswordReset<TProfile = Record<string, unknown>> {
  private readonly userRepository: UserRepositoryPort<TProfile>
  private readonly passwordHasher: PasswordHasherPort
  private readonly resetTokenRepository: ResetTokenRepositoryPort
  private readonly emailSender: EmailSenderPort
  private readonly idGenerator: IdGeneratorPort
  private readonly clock: ClockPort
  private readonly tokenTtlSeconds: number

  constructor(ports: RequestPasswordResetPorts<TProfile>, tokenTtlSeconds = RESET_TOKEN_TTL_SECONDS) {
    this.userRepository = ports.userRepository
    this.passwordHasher = ports.passwordHasher
    this.resetTokenRepository = ports.resetTokenRepository
    this.emailSender = ports.emailSender
    this.idGenerator = ports.idGenerator
    this.clock = ports.clock
    this.tokenTtlSeconds = tokenTtlSeconds
  }

  async execute(input: RequestPasswordResetInput): Promise<void> {
    const email = Email.create(input.email)
    const user = await this.userRepository.findByEmail(email)

    if (user === undefined) {
      // Perform equivalent dummy work to prevent timing-based account enumeration
      const dummyToken = this.idGenerator.generate()
      await this.passwordHasher.hash(dummyToken)
      return
    }

    const rawToken = this.idGenerator.generate()
    const tokenHash = await this.passwordHasher.hash(rawToken)
    const now = this.clock.now()
    const expiresAt = new Date(now.getTime() + this.tokenTtlSeconds * 1000)
    const recordId = this.idGenerator.generate()

    await this.resetTokenRepository.save({
      id: recordId,
      tokenHash,
      userId: user.id,
      expiresAt,
      used: false,
    })

    await this.emailSender.sendPasswordReset(user.email.value, rawToken)
  }
}
