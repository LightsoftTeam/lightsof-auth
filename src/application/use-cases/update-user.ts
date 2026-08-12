import { Email } from '../../domain/email.js'
import { UserAlreadyExistsError, UserNotFoundError } from '../../domain/errors.js'
import type { UserRepositoryPort } from '../ports/outbound/user-repository.port.js'
import type { PasswordHasherPort } from '../ports/outbound/password-hasher.port.js'
import type { ClockPort } from '../ports/outbound/clock.port.js'
import type { UpdateUserInput, UpdateUserOutput } from '../ports/inbound/auth-facade.js'

export interface UpdateUserPorts<TProfile = Record<string, unknown>> {
  userRepository: UserRepositoryPort<TProfile>
  passwordHasher: PasswordHasherPort
  clock: ClockPort
}

export class UpdateUser<TProfile = Record<string, unknown>> {
  private readonly userRepository: UserRepositoryPort<TProfile>
  private readonly passwordHasher: PasswordHasherPort
  private readonly clock: ClockPort

  constructor(ports: UpdateUserPorts<TProfile>) {
    this.userRepository = ports.userRepository
    this.passwordHasher = ports.passwordHasher
    this.clock = ports.clock
  }

  async execute(input: UpdateUserInput<TProfile>): Promise<UpdateUserOutput> {
    const user = await this.userRepository.findById(input.id)
    if (user === undefined) {
      throw new UserNotFoundError(input.id)
    }

    const now = this.clock.now()
    let updated = user

    if (input.roles !== undefined) {
      updated = updated.withRoles(input.roles, now)
    }

    if (input.password !== undefined) {
      const hash = await this.passwordHasher.hash(input.password)
      updated = updated.withPasswordHash(hash, now)
    }

    if (input.profile !== undefined) {
      updated = updated.withProfile(input.profile, now)
    }

    if (input.email !== undefined) {
      const newEmail = Email.create(input.email)
      if (!newEmail.equals(updated.email)) {
        const existing = await this.userRepository.findByEmail(newEmail)
        if (existing !== undefined && existing.id !== updated.id) {
          throw new UserAlreadyExistsError(newEmail.value)
        }
        updated = updated.withEmail(newEmail, now)
      }
    }

    if (input.status !== undefined) {
      updated = updated.withStatus(input.status, now)
    }

    if (input.emailVerified !== undefined) {
      updated = updated.withEmailVerified(input.emailVerified, now)
    }

    if (updated === user) {
      // No changes requested — update timestamp to signal the call was processed
      updated = user.withUpdatedAt(now)
    }

    await this.userRepository.save(updated)

    return { id: updated.id, email: updated.email.value, roles: [...updated.roles] }
  }
}
