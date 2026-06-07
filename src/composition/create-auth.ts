import { CapabilityUnavailableError } from '../domain/errors.js'
import type { Role } from '../domain/role.js'
import { RegisterUser } from '../application/use-cases/register-user.js'
import { LoginUser } from '../application/use-cases/login-user.js'
import { VerifyToken } from '../application/use-cases/verify-token.js'
import { CheckPermission } from '../application/use-cases/check-permission.js'
import { CreateUser } from '../application/use-cases/create-user.js'
import { UpdateUser } from '../application/use-cases/update-user.js'
import { DeleteUser } from '../application/use-cases/delete-user.js'
import { ListUsers } from '../application/use-cases/list-users.js'
import { AssignRole } from '../application/use-cases/assign-role.js'
import { RequestPasswordReset } from '../application/use-cases/request-password-reset.js'
import { ResetPassword } from '../application/use-cases/reset-password.js'

import { BcryptjsPasswordHasher } from '../adapters/outbound/bcrypt/bcryptjs-password-hasher.js'
import { Sha256TokenHasher } from '../adapters/outbound/crypto/sha256-token-hasher.js'
import { JoseTokenIssuer } from '../adapters/outbound/jwt/jose-token-issuer.js'
import { SystemClock } from '../adapters/outbound/system/system-clock.js'
import { CryptoIdGenerator } from '../adapters/outbound/crypto/crypto-id-generator.js'

import type {
  AuthCore,
  AuthWithReset,
  CreateAuthOptions,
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
} from '../application/ports/inbound/auth-facade.js'

import type { UserRepositoryPort } from '../application/ports/outbound/user-repository.port.js'
import type { PasswordHasherPort } from '../application/ports/outbound/password-hasher.port.js'
import type { TokenIssuerPort } from '../application/ports/outbound/token-issuer.port.js'
import type { ClockPort } from '../application/ports/outbound/clock.port.js'
import type { IdGeneratorPort } from '../application/ports/outbound/id-generator.port.js'
import type { EmailSenderPort } from '../application/ports/outbound/email-sender.port.js'
import type { ResetTokenRepositoryPort } from '../application/ports/outbound/reset-token-repository.port.js'

// ---------------------------------------------------------------------------
// Extended options — allows adapter overrides
// ---------------------------------------------------------------------------

export interface CreateAuthOptionsExtended<TProfile = Record<string, unknown>>
  extends CreateAuthOptions<TProfile> {
  /** Override the user-password hasher. Defaults to BcryptjsPasswordHasher. */
  passwordHasher?: PasswordHasherPort
  /** Override the token issuer. Defaults to JoseTokenIssuer. */
  tokenIssuer?: TokenIssuerPort
  /** Override the clock. Defaults to SystemClock. */
  clock?: ClockPort
  /** Override the ID generator. Defaults to CryptoIdGenerator. */
  idGenerator?: IdGeneratorPort
  /**
   * Override the reset-token hasher. Defaults to Sha256TokenHasher.
   * Must be deterministic (no random salt) so findByHash works.
   */
  resetTokenHasher?: PasswordHasherPort
}

// ---------------------------------------------------------------------------
// Overloaded factory signatures
// ---------------------------------------------------------------------------

export function createAuth<TProfile = Record<string, unknown>>(
  options: CreateAuthOptionsExtended<TProfile> & {
    emailSender: EmailSenderPort
    resetTokenRepository: ResetTokenRepositoryPort
  }
): AuthWithReset<TProfile>

export function createAuth<TProfile = Record<string, unknown>>(
  options: CreateAuthOptionsExtended<TProfile>,
): AuthCore<TProfile>

export function createAuth<TProfile = Record<string, unknown>>(
  options: CreateAuthOptionsExtended<TProfile>,
): AuthCore<TProfile> | AuthWithReset<TProfile> {
  const { config } = options

  // Resolve adapters — consumer can override any of these
  const userRepository: UserRepositoryPort<TProfile> = options.userRepository
  const passwordHasher: PasswordHasherPort =
    options.passwordHasher ?? new BcryptjsPasswordHasher(config.bcryptRounds)
  const tokenIssuer: TokenIssuerPort =
    options.tokenIssuer ??
    new JoseTokenIssuer(config.jwtSecret, config.tokenExpiresInSeconds)
  const clock: ClockPort = options.clock ?? new SystemClock()
  const idGenerator: IdGeneratorPort = options.idGenerator ?? new CryptoIdGenerator()
  const resetTokenHasher: PasswordHasherPort =
    options.resetTokenHasher ?? new Sha256TokenHasher(config.jwtSecret)

  const defaultRoles: Role[] = config.defaultRoles ?? ['user']
  const rolePermissions = config.rolePermissions ?? {}

  // Wire use cases
  const registerUser = new RegisterUser<TProfile>(
    { userRepository, passwordHasher, idGenerator, clock },
    defaultRoles,
  )

  const loginUser = new LoginUser<TProfile>(
    { userRepository, passwordHasher, tokenIssuer, clock },
    {
      tokenExpiresInSeconds: config.tokenExpiresInSeconds,
      requireVerifiedEmail: config.requireVerifiedEmail,
    },
  )

  const verifyToken = new VerifyToken({ tokenIssuer })

  const checkPermission = new CheckPermission({ rolePermissions })

  const createUser = new CreateUser<TProfile>(
    { userRepository, passwordHasher, idGenerator, clock },
    defaultRoles,
  )

  const updateUser = new UpdateUser<TProfile>({ userRepository, passwordHasher, clock })

  const deleteUser = new DeleteUser<TProfile>({ userRepository, clock })

  const listUsers = new ListUsers<TProfile>({ userRepository })

  const assignRole = new AssignRole<TProfile>({ userRepository, clock })

  // Core facade
  const core: AuthCore<TProfile> = {
    register: (input: RegisterInput<TProfile>): Promise<RegisterOutput> =>
      registerUser.execute(input),
    login: (input: LoginInput): Promise<LoginOutput<TProfile>> => loginUser.execute(input),
    verifyToken: (token: string): Promise<VerifyTokenOutput> => verifyToken.execute(token),
    checkPermission: (input: CheckPermissionInput): boolean => checkPermission.execute(input),
    createUser: (input: CreateUserInput<TProfile>): Promise<RegisterOutput> =>
      createUser.execute(input),
    updateUser: (input: UpdateUserInput<TProfile>): Promise<UpdateUserOutput> =>
      updateUser.execute(input),
    deleteUser: (id: string): Promise<void> => deleteUser.execute(id),
    listUsers: (input?: ListUsersInput): Promise<ListUsersOutput<TProfile>> =>
      listUsers.execute(input),
    assignRole: (userId: string, role: Role): Promise<UpdateUserOutput> =>
      assignRole.execute(userId, role),
  }

  // If both reset-capability ports are provided, wire the extended facade
  if (options.emailSender !== undefined && options.resetTokenRepository !== undefined) {
    const requestPasswordReset = new RequestPasswordReset<TProfile>({
      userRepository,
      passwordHasher: resetTokenHasher,
      resetTokenRepository: options.resetTokenRepository,
      emailSender: options.emailSender,
      idGenerator,
      clock,
    })

    const resetPassword = new ResetPassword<TProfile>({
      userRepository,
      passwordHasher: resetTokenHasher,
      resetTokenRepository: options.resetTokenRepository,
      clock,
    })

    const withReset: AuthWithReset<TProfile> = {
      ...core,
      requestPasswordReset: (input: RequestPasswordResetInput): Promise<void> =>
        requestPasswordReset.execute(input),
      resetPassword: (input: ResetPasswordInput): Promise<void> => resetPassword.execute(input),
    }

    return withReset
  }

  // Return core with runtime guards for reset methods (defends untyped JS consumers)
  const guardedCore = {
    ...core,
    requestPasswordReset: (_input: RequestPasswordResetInput): Promise<void> =>
      Promise.reject(new CapabilityUnavailableError('requestPasswordReset')),
    resetPassword: (_input: ResetPasswordInput): Promise<void> =>
      Promise.reject(new CapabilityUnavailableError('resetPassword')),
  }

  return guardedCore
}
