import { UserNotFoundError } from '../../domain/errors.js'
import type { UserRepositoryPort } from '../ports/outbound/user-repository.port.js'
import type { ClockPort } from '../ports/outbound/clock.port.js'

export interface DeleteUserPorts<TProfile = Record<string, unknown>> {
  userRepository: UserRepositoryPort<TProfile>
  clock: ClockPort
}

export class DeleteUser<TProfile = Record<string, unknown>> {
  private readonly userRepository: UserRepositoryPort<TProfile>
  private readonly clock: ClockPort

  constructor(ports: DeleteUserPorts<TProfile>) {
    this.userRepository = ports.userRepository
    this.clock = ports.clock
  }

  /** Soft-deletes the user: sets `deletedAt` and persists. Idempotent for an
   * already-deleted user only in that it remains hidden (findById returns
   * undefined), so a second call throws UserNotFoundError. */
  async execute(id: string): Promise<void> {
    const user = await this.userRepository.findById(id)
    if (user === undefined) {
      throw new UserNotFoundError(id)
    }

    await this.userRepository.save(user.markDeleted(this.clock.now()))
  }
}
