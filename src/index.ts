// ---------------------------------------------------------------------------
// Composition root (factory)
// ---------------------------------------------------------------------------
export { createAuth } from './composition/create-auth.js'
export type { CreateAuthOptionsExtended } from './composition/create-auth.js'

// ---------------------------------------------------------------------------
// Facade types & DTOs
// ---------------------------------------------------------------------------
export type {
  AuthCore,
  AuthWithReset,
  AuthConfig,
  CreateAuthOptions,
  Principal,
  RegisterInput,
  RegisterOutput,
  LoginInput,
  LoginOutput,
  VerifyTokenOutput,
  CheckPermissionInput,
  CreateUserInput,
  UpdateUserInput,
  UpdateUserOutput,
  ListUsersInput,
  ListUsersOutput,
  RequestPasswordResetInput,
  ResetPasswordInput,
} from './application/ports/inbound/auth-facade.js'

// ---------------------------------------------------------------------------
// Outbound ports (for custom adapter authors)
// ---------------------------------------------------------------------------
export type { UserRepositoryPort, CursorPage, ListUsersOptions } from './application/ports/outbound/user-repository.port.js'
export type { PasswordHasherPort } from './application/ports/outbound/password-hasher.port.js'
export type { TokenIssuerPort, TokenIssueOptions } from './application/ports/outbound/token-issuer.port.js'
export type { ClockPort } from './application/ports/outbound/clock.port.js'
export type { IdGeneratorPort } from './application/ports/outbound/id-generator.port.js'
export type { EmailSenderPort } from './application/ports/outbound/email-sender.port.js'
export type { ResetTokenRepositoryPort, ResetTokenRecord } from './application/ports/outbound/reset-token-repository.port.js'

// ---------------------------------------------------------------------------
// Domain entities & value objects
// ---------------------------------------------------------------------------
export { User } from './domain/user.js'
export type { UserProps, PublicUser, UserRow, UserStatus } from './domain/user.js'
export { Email } from './domain/email.js'
export type { Role, Permission } from './domain/role.js'
export { can } from './domain/role.js'

// ---------------------------------------------------------------------------
// Domain errors
// ---------------------------------------------------------------------------
export {
  AuthError,
  UserAlreadyExistsError,
  UserNotFoundError,
  InvalidCredentialsError,
  InvalidTokenError,
  TokenExpiredError,
  AccountDisabledError,
  EmailNotVerifiedError,
  InvalidEmailError,
  CapabilityUnavailableError,
  InvalidResetTokenError,
} from './domain/errors.js'

// ---------------------------------------------------------------------------
// Core adapters (no @azure/cosmos import in this graph)
// ---------------------------------------------------------------------------
export { BcryptjsPasswordHasher } from './adapters/outbound/bcrypt/bcryptjs-password-hasher.js'
export { Sha256TokenHasher } from './adapters/outbound/crypto/sha256-token-hasher.js'
export { CryptoIdGenerator } from './adapters/outbound/crypto/crypto-id-generator.js'
export { JoseTokenIssuer } from './adapters/outbound/jwt/jose-token-issuer.js'
export { SystemClock } from './adapters/outbound/system/system-clock.js'
