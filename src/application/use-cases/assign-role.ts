import { UserNotFoundError } from '../../domain/errors.js'
import type { Role } from '../../domain/role.js'
import type { UserRepositoryPort } from '../ports/outbound/user-repository.port.js'
import type { ClockPort } from '../ports/outbound/clock.port.js'
import type { UpdateUserOutput } from '../ports/inbound/auth-facade.js'

export interface AssignRolePorts<TProfile = Record<string, unknown>> {
  userRepository: UserRepositoryPort<TProfile>
  clock: ClockPort
}

export class AssignRole<TProfile = Record<string, unknown>> {
  private readonly userRepository: UserRepositoryPort<TProfile>
  private readonly clock: ClockPort

  constructor(ports: AssignRolePorts<TProfile>) {
    this.userRepository = ports.userRepository
    this.clock = ports.clock
  }

  async execute(userId: string, role: Role): Promise<UpdateUserOutput> {
    const user = await this.userRepository.findById(userId)
    if (user === undefined) {
      throw new UserNotFoundError(userId)
    }

    const now = this.clock.now()
    const updated = user.withRole(role, now)
    await this.userRepository.save(updated)

    return { id: updated.id, email: updated.email.value, roles: [...updated.roles] }
  }
}
