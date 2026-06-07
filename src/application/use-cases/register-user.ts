import { Email } from '../../domain/email.js'
import { User } from '../../domain/user.js'
import { UserAlreadyExistsError } from '../../domain/errors.js'
import type { Role } from '../../domain/role.js'
import type { UserRepositoryPort } from '../ports/outbound/user-repository.port.js'
import type { PasswordHasherPort } from '../ports/outbound/password-hasher.port.js'
import type { IdGeneratorPort } from '../ports/outbound/id-generator.port.js'
import type { ClockPort } from '../ports/outbound/clock.port.js'
import type { RegisterInput, RegisterOutput } from '../ports/inbound/auth-facade.js'

export interface RegisterUserPorts<TProfile = Record<string, unknown>> {
  userRepository: UserRepositoryPort<TProfile>
  passwordHasher: PasswordHasherPort
  idGenerator: IdGeneratorPort
  clock: ClockPort
}

export class RegisterUser<TProfile = Record<string, unknown>> {
  private readonly userRepository: UserRepositoryPort<TProfile>
  private readonly passwordHasher: PasswordHasherPort
  private readonly idGenerator: IdGeneratorPort
  private readonly clock: ClockPort
  private readonly defaultRoles: Role[]

  constructor(ports: RegisterUserPorts<TProfile>, defaultRoles: Role[] = ['user']) {
    this.userRepository = ports.userRepository
    this.passwordHasher = ports.passwordHasher
    this.idGenerator = ports.idGenerator
    this.clock = ports.clock
    this.defaultRoles = defaultRoles
  }

  async execute(input: RegisterInput<TProfile>): Promise<RegisterOutput> {
    const email = Email.create(input.email)

    const existing = await this.userRepository.findByEmail(email)
    if (existing !== undefined) {
      throw new UserAlreadyExistsError(email.value)
    }

    const passwordHash = await this.passwordHasher.hash(input.password)
    const roles: Role[] = input.roles !== undefined && input.roles.length > 0
      ? input.roles
      : this.defaultRoles
    const now = this.clock.now()
    const id = this.idGenerator.generate()

    const user = User.create<TProfile>({
      id,
      email,
      passwordHash,
      roles,
      profile: input.profile,
      status: 'active',
      emailVerified: false,
      createdAt: now,
      updatedAt: now,
    })
    await this.userRepository.save(user)

    return { id: user.id, email: user.email.value, roles: [...user.roles] }
  }
}
