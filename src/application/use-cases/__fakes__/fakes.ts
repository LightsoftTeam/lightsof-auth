/**
 * In-memory fake implementations of all outbound ports.
 * Used exclusively in use-case tests — no real crypto/db/network.
 */

import { User } from '../../../domain/user.js'
import { Email } from '../../../domain/email.js'
import type { UserRepositoryPort, CursorPage, ListUsersOptions } from '../../ports/outbound/user-repository.port.js'
import type { PasswordHasherPort } from '../../ports/outbound/password-hasher.port.js'
import type { TokenIssuerPort } from '../../ports/outbound/token-issuer.port.js'
import type { ClockPort } from '../../ports/outbound/clock.port.js'
import type { IdGeneratorPort } from '../../ports/outbound/id-generator.port.js'
import type { EmailSenderPort } from '../../ports/outbound/email-sender.port.js'
import type { ResetTokenRepositoryPort, ResetTokenRecord } from '../../ports/outbound/reset-token-repository.port.js'
import type { Principal } from '../../ports/inbound/auth-facade.js'

// ---------------------------------------------------------------------------
// FakeUserRepository
// ---------------------------------------------------------------------------

export class FakeUserRepository<TProfile = Record<string, unknown>>
  implements UserRepositoryPort<TProfile>
{
  private readonly store = new Map<string, User<TProfile>>()

  async findById(id: string): Promise<User<TProfile> | undefined> {
    const user = this.store.get(id)
    return user !== undefined && !user.isDeleted ? user : undefined
  }

  async findByEmail(email: Email): Promise<User<TProfile> | undefined> {
    for (const user of this.store.values()) {
      if (!user.isDeleted && user.email.equals(email)) return user
    }
    return undefined
  }

  async save(user: User<TProfile>): Promise<void> {
    this.store.set(user.id, user)
  }

  async list(options?: ListUsersOptions): Promise<CursorPage<User<TProfile>>> {
    const items = [...this.store.values()].filter((user) => !user.isDeleted)
    const limit = options?.limit ?? items.length
    const startIndex = options?.cursor ? parseInt(options.cursor, 10) : 0
    const page = items.slice(startIndex, startIndex + limit)
    const nextCursor = startIndex + limit < items.length
      ? String(startIndex + limit)
      : undefined
    return { items: page, nextCursor }
  }

  // Helpers for tests — `size`/`all` reflect only visible (non-deleted) users.
  size(): number { return this.all().length }
  all(): User<TProfile>[] { return [...this.store.values()].filter((u) => !u.isDeleted) }
  /** Raw access including soft-deleted records, for assertions on deletedAt. */
  rawById(id: string): User<TProfile> | undefined { return this.store.get(id) }
  seed(user: User<TProfile>): void { this.store.set(user.id, user) }
}

// ---------------------------------------------------------------------------
// FakePasswordHasher — deterministic, synchronous-style (no real bcrypt)
// ---------------------------------------------------------------------------

export class FakePasswordHasher implements PasswordHasherPort {
  async hash(plain: string): Promise<string> {
    return `hashed:${plain}`
  }

  async compare(plain: string, hash: string): Promise<boolean> {
    return hash === `hashed:${plain}`
  }
}

// ---------------------------------------------------------------------------
// FakeTokenIssuer
// ---------------------------------------------------------------------------

export class FakeTokenIssuer implements TokenIssuerPort {
  private readonly tokens = new Map<string, Principal>()
  private counter = 0
  private nextVerifyError: Error | undefined

  async issue(principal: Principal): Promise<string> {
    const token = `token-${++this.counter}`
    this.tokens.set(token, principal)
    return token
  }

  async verify(token: string): Promise<Principal> {
    if (this.nextVerifyError !== undefined) {
      const err = this.nextVerifyError
      this.nextVerifyError = undefined
      throw err
    }
    const principal = this.tokens.get(token)
    if (principal === undefined) throw new Error('Invalid token')
    return principal
  }

  // Helper for tests
  issued(): string[] { return [...this.tokens.keys()] }
  setNextVerifyError(err: Error): void { this.nextVerifyError = err }
}

// ---------------------------------------------------------------------------
// FakeClock — controllable time
// ---------------------------------------------------------------------------

export class FakeClock implements ClockPort {
  private _now: Date

  constructor(initial: Date = new Date('2024-01-01T00:00:00Z')) {
    this._now = initial
  }

  now(): Date { return this._now }

  advance(ms: number): void {
    this._now = new Date(this._now.getTime() + ms)
  }

  set(date: Date): void {
    this._now = date
  }
}

// ---------------------------------------------------------------------------
// FakeIdGenerator — deterministic sequential ids
// ---------------------------------------------------------------------------

export class FakeIdGenerator implements IdGeneratorPort {
  private counter = 0

  generate(): string {
    return `id-${++this.counter}`
  }

  reset(): void { this.counter = 0 }
}

// ---------------------------------------------------------------------------
// FakeEmailSender — captures sent emails
// ---------------------------------------------------------------------------

export interface SentEmail {
  to: string
  rawToken: string
}

export class FakeEmailSender implements EmailSenderPort {
  readonly sent: SentEmail[] = []

  async sendPasswordReset(to: string, rawToken: string): Promise<void> {
    this.sent.push({ to, rawToken })
  }
}

// ---------------------------------------------------------------------------
// FakeResetTokenRepository — in-memory store keyed by hash
// ---------------------------------------------------------------------------

export class FakeResetTokenRepository implements ResetTokenRepositoryPort {
  private readonly store = new Map<string, ResetTokenRecord>()

  async save(record: ResetTokenRecord): Promise<void> {
    this.store.set(record.tokenHash, record)
  }

  async findByHash(tokenHash: string): Promise<ResetTokenRecord | undefined> {
    return this.store.get(tokenHash)
  }

  async invalidate(id: string): Promise<void> {
    for (const [key, record] of this.store.entries()) {
      if (record.id === id) {
        this.store.set(key, { ...record, used: true })
        return
      }
    }
  }

  // Helper: build a seeded record with hashed token from FakePasswordHasher convention
  seedToken(userId: string, rawToken: string, expiresAt: Date, used = false): ResetTokenRecord {
    const record: ResetTokenRecord = {
      id: `rec-${rawToken}`,
      tokenHash: `hashed:${rawToken}`,
      userId,
      expiresAt,
      used,
    }
    this.store.set(record.tokenHash, record)
    return record
  }
}

// ---------------------------------------------------------------------------
// Helper: build a User quickly in tests
// ---------------------------------------------------------------------------

export function makeUser(overrides: Partial<{
  id: string
  email: string
  passwordHash: string
  roles: string[]
  status: 'active' | 'disabled'
  emailVerified: boolean
  emailVerifiedAt: Date | null
  lastLoginAt: Date | null
  deletedAt: Date | null
  profile: Record<string, unknown>
  createdAt: Date
  updatedAt: Date
}> = {}): User<Record<string, unknown>> {
  const NOW = new Date('2024-01-01T00:00:00Z')
  return User.create<Record<string, unknown>>({
    id: overrides.id ?? 'user-1',
    email: Email.create(overrides.email ?? 'user@example.com'),
    passwordHash: overrides.passwordHash ?? 'hashed:secret',
    roles: overrides.roles ?? ['user'],
    profile: overrides.profile ?? {},
    status: overrides.status ?? 'active',
    emailVerified: overrides.emailVerified ?? false,
    emailVerifiedAt: overrides.emailVerifiedAt ?? null,
    lastLoginAt: overrides.lastLoginAt ?? null,
    deletedAt: overrides.deletedAt ?? null,
    createdAt: overrides.createdAt ?? NOW,
    updatedAt: overrides.updatedAt ?? NOW,
  })
}
