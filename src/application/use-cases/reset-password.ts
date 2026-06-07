import { InvalidResetTokenError } from '../../domain/errors.js'
import type { UserRepositoryPort } from '../ports/outbound/user-repository.port.js'
import type { PasswordHasherPort } from '../ports/outbound/password-hasher.port.js'
import type { ResetTokenRepositoryPort } from '../ports/outbound/reset-token-repository.port.js'
import type { ClockPort } from '../ports/outbound/clock.port.js'
import type { ResetPasswordInput } from '../ports/inbound/auth-facade.js'

export interface ResetPasswordPorts<TProfile = Record<string, unknown>> {
  userRepository: UserRepositoryPort<TProfile>
  passwordHasher: PasswordHasherPort
  resetTokenRepository: ResetTokenRepositoryPort
  clock: ClockPort
}

export class ResetPassword<TProfile = Record<string, unknown>> {
  private readonly userRepository: UserRepositoryPort<TProfile>
  private readonly passwordHasher: PasswordHasherPort
  private readonly resetTokenRepository: ResetTokenRepositoryPort
  private readonly clock: ClockPort

  constructor(ports: ResetPasswordPorts<TProfile>) {
    this.userRepository = ports.userRepository
    this.passwordHasher = ports.passwordHasher
    this.resetTokenRepository = ports.resetTokenRepository
    this.clock = ports.clock
  }

  async execute(input: ResetPasswordInput): Promise<void> {
    // Hash the incoming raw token and look up the stored record
    const tokenHash = await this.passwordHasher.hash(input.rawToken)
    const record = await this.resetTokenRepository.findByHash(tokenHash)

    if (record === undefined || record.used || record.expiresAt <= this.clock.now()) {
      throw new InvalidResetTokenError()
    }

    const user = await this.userRepository.findById(record.userId)
    if (user === undefined) {
      throw new InvalidResetTokenError()
    }

    const now = this.clock.now()
    const newHash = await this.passwordHasher.hash(input.newPassword)
    const updated = user.withPasswordHash(newHash, now)

    await this.userRepository.save(updated)
    await this.resetTokenRepository.invalidate(record.id)
  }
}
