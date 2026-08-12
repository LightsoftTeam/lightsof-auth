import { type Role } from '../../../domain/role.js'
import { type PublicUser, type UserStatus } from '../../../domain/user.js'

// ---------------------------------------------------------------------------
// Shared principal type (embedded in tokens and returned by verify)
// ---------------------------------------------------------------------------

export interface Principal {
  userId: string
  email: string
  roles: Role[]
}

// ---------------------------------------------------------------------------
// Input / Output DTOs
// ---------------------------------------------------------------------------

export interface RegisterInput<TProfile = Record<string, unknown>> {
  email: string
  password: string
  roles?: Role[]
  profile: TProfile
}

export interface RegisterOutput {
  id: string
  email: string
  roles: Role[]
}

export interface LoginInput {
  email: string
  password: string
}

export interface LoginOutput<TProfile = Record<string, unknown>> {
  token: string
  user: PublicUser<TProfile>
}

export interface VerifyTokenOutput {
  principal: Principal
}

export interface CheckPermissionInput {
  roles: Role[]
  permission: string
}

export interface CreateUserInput<TProfile = Record<string, unknown>> {
  email: string
  password: string
  roles?: Role[]
  profile: TProfile
}

export interface UpdateUserInput<TProfile = Record<string, unknown>> {
  id: string
  /** Changing the email resets emailVerified to false unless emailVerified is also passed in this same call. */
  email?: string
  roles?: Role[]
  password?: string
  /** Full replacement of the profile object. */
  profile?: TProfile
  status?: UserStatus
  emailVerified?: boolean
}

export interface UpdateUserOutput {
  id: string
  email: string
  roles: Role[]
}

export interface ListUsersInput {
  cursor?: string
  limit?: number
}

export interface ListUsersOutput<TProfile = Record<string, unknown>> {
  users: Array<PublicUser<TProfile>>
  nextCursor: string | undefined
}

export interface RequestPasswordResetInput {
  email: string
}

export interface ResetPasswordInput {
  rawToken: string
  newPassword: string
}

// ---------------------------------------------------------------------------
// Configuration types
// ---------------------------------------------------------------------------

export interface AuthConfig {
  /** JWT signing secret (HS256) or PEM key. */
  jwtSecret: string
  /** Token lifetime in seconds. Default: 3600. */
  tokenExpiresInSeconds?: number
  /** bcrypt cost factor. Default: 12. */
  bcryptRounds?: number
  /** Default roles assigned on register when none provided. Default: ['user']. */
  defaultRoles?: Role[]
  /** Role → permission map for RBAC. Required for checkPermission to work. */
  rolePermissions?: Record<Role, string[]>
  /** When true, login rejects users whose email is not verified. Default: false. */
  requireVerifiedEmail?: boolean
}

export interface CreateAuthOptions<TProfile = Record<string, unknown>> {
  config: AuthConfig
  /** Required ports */
  userRepository: import('../outbound/user-repository.port.js').UserRepositoryPort<TProfile>
  /** Optional ports — omit to disable corresponding capabilities */
  emailSender?: import('../outbound/email-sender.port.js').EmailSenderPort
  resetTokenRepository?: import('../outbound/reset-token-repository.port.js').ResetTokenRepositoryPort
}

// ---------------------------------------------------------------------------
// Facade interfaces
// ---------------------------------------------------------------------------

/**
 * Core authentication capabilities — always available.
 */
export interface AuthCore<TProfile = Record<string, unknown>> {
  register(input: RegisterInput<TProfile>): Promise<RegisterOutput>
  login(input: LoginInput): Promise<LoginOutput<TProfile>>
  verifyToken(token: string): Promise<VerifyTokenOutput>
  checkPermission(input: CheckPermissionInput): boolean

  // User management
  createUser(input: CreateUserInput<TProfile>): Promise<RegisterOutput>
  updateUser(input: UpdateUserInput<TProfile>): Promise<UpdateUserOutput>
  /** Soft-deletes the user (stamps `deletedAt`). The record is retained but
   * hidden from all queries and can no longer log in. Throws if not found. */
  deleteUser(id: string): Promise<void>
  listUsers(input?: ListUsersInput): Promise<ListUsersOutput<TProfile>>
  assignRole(userId: string, role: Role): Promise<UpdateUserOutput>
}

/**
 * Extended facade when email + reset-token adapters are wired.
 */
export interface AuthWithReset<TProfile = Record<string, unknown>> extends AuthCore<TProfile> {
  requestPasswordReset(input: RequestPasswordResetInput): Promise<void>
  resetPassword(input: ResetPasswordInput): Promise<void>
}
