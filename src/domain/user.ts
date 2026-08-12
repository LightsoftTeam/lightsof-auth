import { type Email } from './email.js'
import { type Role } from './role.js'

export type UserStatus = 'active' | 'disabled'

export interface UserProps<TProfile = Record<string, unknown>> {
  id: string
  email: Email
  passwordHash: string
  roles: Role[]
  profile: TProfile
  status?: UserStatus
  emailVerified?: boolean
  emailVerifiedAt?: Date | null
  lastLoginAt?: Date | null
  deletedAt?: Date | null
  createdAt: Date
  updatedAt: Date
}

export interface PublicUser<TProfile = Record<string, unknown>> {
  id: string
  email: string
  roles: readonly Role[]
  profile: TProfile
  status: UserStatus
  emailVerified: boolean
  emailVerifiedAt: Date | null
  lastLoginAt: Date | null
  deletedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

/** Row shape coming from persistence (email stored as string, dates may be strings). */
export interface UserRow<TProfile = Record<string, unknown>> {
  id: string
  email: string
  passwordHash: string
  roles: Role[]
  profile?: TProfile
  status?: UserStatus
  emailVerified?: boolean
  emailVerifiedAt?: Date | string | null
  lastLoginAt?: Date | string | null
  deletedAt?: Date | string | null
  createdAt: Date | string
  updatedAt: Date | string
}

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value)
}

function toNullableDate(value: Date | string | null | undefined): Date | null {
  if (value === null || value === undefined) return null
  return toDate(value)
}

export class User<TProfile = Record<string, unknown>> {
  readonly id: string
  readonly email: Email
  readonly passwordHash: string
  readonly roles: readonly Role[]
  readonly profile: TProfile
  readonly status: UserStatus
  readonly emailVerified: boolean
  readonly emailVerifiedAt: Date | null
  readonly lastLoginAt: Date | null
  readonly deletedAt: Date | null
  readonly createdAt: Date
  readonly updatedAt: Date

  private constructor(props: Required<UserProps<TProfile>>) {
    this.id = props.id
    this.email = props.email
    this.passwordHash = props.passwordHash
    this.roles = Object.freeze([...props.roles])
    this.profile = props.profile
    this.status = props.status
    this.emailVerified = props.emailVerified
    this.emailVerifiedAt = props.emailVerifiedAt
    this.lastLoginAt = props.lastLoginAt
    this.deletedAt = props.deletedAt
    this.createdAt = props.createdAt
    this.updatedAt = props.updatedAt
  }

  static create<TProfile = Record<string, unknown>>(props: UserProps<TProfile>): User<TProfile> {
    return new User<TProfile>({
      id: props.id,
      email: props.email,
      passwordHash: props.passwordHash,
      roles: props.roles,
      profile: props.profile,
      status: props.status ?? 'active',
      emailVerified: props.emailVerified ?? false,
      emailVerifiedAt: props.emailVerifiedAt ?? null,
      lastLoginAt: props.lastLoginAt ?? null,
      deletedAt: props.deletedAt ?? null,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
    })
  }

  /** Rehydrate from a persistence row (email as string, dates may be strings). */
  static rehydrate<TProfile = Record<string, unknown>>(
    row: UserRow<TProfile>,
    emailVo: Email,
  ): User<TProfile> {
    return new User<TProfile>({
      id: row.id,
      email: emailVo,
      passwordHash: row.passwordHash,
      roles: row.roles,
      profile: (row.profile ?? ({} as TProfile)),
      status: row.status ?? 'active',
      emailVerified: row.emailVerified ?? false,
      emailVerifiedAt: toNullableDate(row.emailVerifiedAt),
      lastLoginAt: toNullableDate(row.lastLoginAt),
      deletedAt: toNullableDate(row.deletedAt),
      createdAt: toDate(row.createdAt),
      updatedAt: toDate(row.updatedAt),
    })
  }

  private clone(overrides: Partial<Required<UserProps<TProfile>>>): User<TProfile> {
    return new User<TProfile>({
      id: this.id,
      email: this.email,
      passwordHash: this.passwordHash,
      roles: [...this.roles],
      profile: this.profile,
      status: this.status,
      emailVerified: this.emailVerified,
      emailVerifiedAt: this.emailVerifiedAt,
      lastLoginAt: this.lastLoginAt,
      deletedAt: this.deletedAt,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      ...overrides,
    })
  }

  /** Returns a new User with the given role appended (no duplicates). */
  withRole(role: Role, now: Date): User<TProfile> {
    const roles = this.roles.includes(role) ? [...this.roles] : [...this.roles, role]
    return this.clone({ roles, updatedAt: now })
  }

  /** Returns a new User with the given roles replacing existing ones. */
  withRoles(roles: Role[], now: Date): User<TProfile> {
    return this.clone({ roles: [...roles], updatedAt: now })
  }

  /** Returns a new User with an updated password hash. */
  withPasswordHash(hash: string, now: Date): User<TProfile> {
    return this.clone({ passwordHash: hash, updatedAt: now })
  }

  /** Returns a new User with the profile replaced. */
  withProfile(profile: TProfile, now: Date): User<TProfile> {
    return this.clone({ profile, updatedAt: now })
  }

  /** Returns a new User with the given account status. */
  withStatus(status: UserStatus, now: Date): User<TProfile> {
    return this.clone({ status, updatedAt: now })
  }

  /**
   * Returns a new User with the email replaced. The new address is always
   * unverified — callers must re-confirm it through the normal verification
   * flow, or pass `emailVerified: true` explicitly in the same update.
   */
  withEmail(email: Email, now: Date): User<TProfile> {
    return this.clone({
      email,
      emailVerified: false,
      emailVerifiedAt: null,
      updatedAt: now,
    })
  }

  /**
   * Returns a new User with the email-verified flag set.
   * Sets emailVerifiedAt to `now` when verified, null when un-verified.
   */
  withEmailVerified(verified: boolean, now: Date): User<TProfile> {
    return this.clone({
      emailVerified: verified,
      emailVerifiedAt: verified ? now : null,
      updatedAt: now,
    })
  }

  /**
   * Records a successful login. Sets lastLoginAt = at.
   * Does NOT bump updatedAt — login is an authentication event, not an
   * administrative mutation of the user record.
   */
  recordLogin(at: Date): User<TProfile> {
    return this.clone({ lastLoginAt: at })
  }

  /** Returns a new User with an updated timestamp. */
  withUpdatedAt(now: Date): User<TProfile> {
    return this.clone({ updatedAt: now })
  }

  /** True when the user has been soft-deleted. */
  get isDeleted(): boolean {
    return this.deletedAt !== null
  }

  /** Returns a new soft-deleted User (sets deletedAt = now). */
  markDeleted(now: Date): User<TProfile> {
    return this.clone({ deletedAt: now, updatedAt: now })
  }

  /** Returns the public-safe representation (no passwordHash). */
  toPublic(): PublicUser<TProfile> {
    return {
      id: this.id,
      email: this.email.value,
      roles: this.roles,
      profile: this.profile,
      status: this.status,
      emailVerified: this.emailVerified,
      emailVerifiedAt: this.emailVerifiedAt,
      lastLoginAt: this.lastLoginAt,
      deletedAt: this.deletedAt,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    }
  }
}
