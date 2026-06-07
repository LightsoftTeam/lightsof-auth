import { type User } from '../../../domain/user.js'
import { type Email } from '../../../domain/email.js'

export interface CursorPage<T> {
  items: T[]
  /** Opaque cursor for the next page; undefined when no more pages. */
  nextCursor: string | undefined
}

export interface ListUsersOptions {
  cursor?: string
  limit?: number
}

/**
 * Persistence port for users.
 *
 * Soft-delete contract: queries hide soft-deleted users (those with a non-null
 * `deletedAt`). `findById` / `findByEmail` return `undefined` for them and
 * `list` omits them. A user is soft-deleted by persisting it via `save` with
 * `deletedAt` set (see `User.markDeleted`); there is no physical delete.
 */
export interface UserRepositoryPort<TProfile = Record<string, unknown>> {
  findById(id: string): Promise<User<TProfile> | undefined>
  findByEmail(email: Email): Promise<User<TProfile> | undefined>
  save(user: User<TProfile>): Promise<void>
  list(options?: ListUsersOptions): Promise<CursorPage<User<TProfile>>>
}
