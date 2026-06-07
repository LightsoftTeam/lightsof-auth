import type { UserRepositoryPort } from '../ports/outbound/user-repository.port.js'
import type { ListUsersInput, ListUsersOutput } from '../ports/inbound/auth-facade.js'

export interface ListUsersPorts<TProfile = Record<string, unknown>> {
  userRepository: UserRepositoryPort<TProfile>
}

export class ListUsers<TProfile = Record<string, unknown>> {
  private readonly userRepository: UserRepositoryPort<TProfile>

  constructor(ports: ListUsersPorts<TProfile>) {
    this.userRepository = ports.userRepository
  }

  async execute(input?: ListUsersInput): Promise<ListUsersOutput<TProfile>> {
    const page = await this.userRepository.list({
      cursor: input?.cursor,
      limit: input?.limit,
    })

    return {
      users: page.items.map(u => u.toPublic()),
      nextCursor: page.nextCursor,
    }
  }
}
