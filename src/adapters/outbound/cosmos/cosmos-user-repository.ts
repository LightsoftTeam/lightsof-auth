import type { Container, SqlQuerySpec } from '@azure/cosmos'
import { Email } from '../../../domain/email.js'
import { User, type UserRow } from '../../../domain/user.js'
import type { UserRepositoryPort, CursorPage, ListUsersOptions } from '../../../application/ports/outbound/user-repository.port.js'

/** SQL predicate that excludes soft-deleted users (deletedAt missing or null). */
const NOT_DELETED = '(NOT IS_DEFINED(c.deletedAt) OR IS_NULL(c.deletedAt))'

interface CosmosUserItem<TProfile> {
  id: string
  email: string
  passwordHash: string
  roles: string[]
  profile: TProfile
  status: string
  emailVerified: boolean
  emailVerifiedAt: string | null
  lastLoginAt: string | null
  deletedAt: string | null
  createdAt: string
  updatedAt: string
}

function rowFromItem<TProfile>(item: CosmosUserItem<TProfile>): UserRow<TProfile> {
  return {
    id: item.id,
    email: item.email,
    passwordHash: item.passwordHash,
    roles: item.roles,
    profile: item.profile,
    status: item.status === 'disabled' ? 'disabled' : 'active',
    emailVerified: item.emailVerified ?? false,
    emailVerifiedAt: item.emailVerifiedAt ?? null,
    lastLoginAt: item.lastLoginAt ?? null,
    deletedAt: item.deletedAt ?? null,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }
}

function toItem<TProfile>(user: User<TProfile>): CosmosUserItem<TProfile> {
  return {
    id: user.id,
    email: user.email.value,
    passwordHash: user.passwordHash,
    roles: [...user.roles],
    profile: user.profile,
    status: user.status,
    emailVerified: user.emailVerified,
    emailVerifiedAt: user.emailVerifiedAt !== null ? user.emailVerifiedAt.toISOString() : null,
    lastLoginAt: user.lastLoginAt !== null ? user.lastLoginAt.toISOString() : null,
    deletedAt: user.deletedAt !== null ? user.deletedAt.toISOString() : null,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  }
}

function hydrateUser<TProfile>(item: CosmosUserItem<TProfile>): User<TProfile> {
  const emailVo = Email.create(item.email)
  return User.rehydrate<TProfile>(rowFromItem(item), emailVo)
}

export class CosmosUserRepository<TProfile = Record<string, unknown>>
  implements UserRepositoryPort<TProfile>
{
  private readonly container: Container

  constructor(container: Container) {
    this.container = container
  }

  async findById(id: string): Promise<User<TProfile> | undefined> {
    try {
      const { resource } = await this.container.item(id, id).read<CosmosUserItem<TProfile>>()
      if (resource === undefined || (resource.deletedAt ?? null) !== null) return undefined
      return hydrateUser(resource)
    } catch (err: unknown) {
      if (isCosmosNotFound(err)) return undefined
      throw err
    }
  }

  async findByEmail(email: Email): Promise<User<TProfile> | undefined> {
    const query: SqlQuerySpec = {
      query: `SELECT * FROM c WHERE c.email = @email AND ${NOT_DELETED}`,
      parameters: [{ name: '@email', value: email.value }],
    }

    const { resources } = await this.container.items.query<CosmosUserItem<TProfile>>(query).fetchAll()
    const item = resources[0]
    return item !== undefined ? hydrateUser(item) : undefined
  }

  async save(user: User<TProfile>): Promise<void> {
    await this.container.items.upsert(toItem(user))
  }

  async list(options?: ListUsersOptions): Promise<CursorPage<User<TProfile>>> {
    const limit = options?.limit ?? 50
    const continuationToken = options?.cursor

    const querySpec: SqlQuerySpec = {
      query: `SELECT * FROM c WHERE ${NOT_DELETED} ORDER BY c._ts`,
    }

    const iterator = this.container.items.query<CosmosUserItem<TProfile>>(querySpec, {
      maxItemCount: limit,
      continuationToken,
    })

    const response = await iterator.fetchNext()
    const users = response.resources.map(hydrateUser)

    return {
      items: users,
      nextCursor: response.continuationToken ?? undefined,
    }
  }
}

function isCosmosNotFound(err: unknown): boolean {
  return (
    err !== null &&
    typeof err === 'object' &&
    'code' in err &&
    (err as { code: number }).code === 404
  )
}
