import { describe, it, expect, beforeEach } from 'vitest'
import { RegisterUser } from './register-user.js'
import {
  FakeUserRepository,
  FakePasswordHasher,
  FakeIdGenerator,
  FakeClock,
  makeUser,
} from './__fakes__/fakes.js'
import { UserAlreadyExistsError } from '../../domain/errors.js'

describe('RegisterUser', () => {
  let repo: FakeUserRepository
  let hasher: FakePasswordHasher
  let idGen: FakeIdGenerator
  let clock: FakeClock
  let useCase: RegisterUser

  beforeEach(() => {
    repo = new FakeUserRepository()
    hasher = new FakePasswordHasher()
    idGen = new FakeIdGenerator()
    clock = new FakeClock()
    useCase = new RegisterUser({ userRepository: repo, passwordHasher: hasher, idGenerator: idGen, clock })
  })

  it('creates and persists a new user', async () => {
    const result = await useCase.execute({ email: 'a@b.com', password: 'secret', profile: {} })

    expect(result.email).toBe('a@b.com')
    expect(result.id).toBeDefined()
    expect(repo.size()).toBe(1)
  })

  it('hashes the password before storing', async () => {
    await useCase.execute({ email: 'a@b.com', password: 'mypassword', profile: {} })

    const [user] = repo.all()
    expect(user.passwordHash).toBe('hashed:mypassword')
  })

  it('does NOT return the password hash', async () => {
    const result = await useCase.execute({ email: 'a@b.com', password: 'secret', profile: {} })

    expect(result).not.toHaveProperty('passwordHash')
  })

  it('assigns provided roles', async () => {
    const result = await useCase.execute({ email: 'a@b.com', password: 'secret', roles: ['admin'], profile: {} })

    expect(result.roles).toEqual(['admin'])
  })

  it('uses default role ["user"] when no roles provided', async () => {
    const result = await useCase.execute({ email: 'a@b.com', password: 'secret', profile: {} })

    expect(result.roles).toEqual(['user'])
  })

  it('uses custom default roles when configured', async () => {
    const customCase = new RegisterUser(
      { userRepository: repo, passwordHasher: hasher, idGenerator: idGen, clock },
      ['user', 'member'],
    )
    const result = await customCase.execute({ email: 'a@b.com', password: 'secret', profile: {} })

    expect(result.roles).toEqual(['user', 'member'])
  })

  it('normalises email to lowercase', async () => {
    const result = await useCase.execute({ email: 'A@B.COM', password: 'secret', profile: {} })

    expect(result.email).toBe('a@b.com')
  })

  it('stores the profile and sets default state (active, unverified)', async () => {
    type Profile = { firstName: string; lastName: string }
    const typedCase = new RegisterUser<Profile>({
      userRepository: repo as unknown as FakeUserRepository<Profile>,
      passwordHasher: hasher,
      idGenerator: idGen,
      clock,
    })

    await typedCase.execute({
      email: 'a@b.com',
      password: 'secret',
      profile: { firstName: 'Ada', lastName: 'Lovelace' },
    })

    const [user] = repo.all()
    expect(user.profile).toEqual({ firstName: 'Ada', lastName: 'Lovelace' })
    expect(user.status).toBe('active')
    expect(user.emailVerified).toBe(false)
    expect(user.emailVerifiedAt).toBeNull()
    expect(user.lastLoginAt).toBeNull()
  })

  it('throws UserAlreadyExistsError for duplicate email', async () => {
    repo.seed(makeUser({ email: 'a@b.com' }))

    await expect(useCase.execute({ email: 'a@b.com', password: 'secret', profile: {} }))
      .rejects.toThrow(UserAlreadyExistsError)
  })

  it('uses IdGeneratorPort for the user id', async () => {
    const result = await useCase.execute({ email: 'a@b.com', password: 'secret', profile: {} })

    expect(result.id).toBe('id-1')
  })

  it('uses ClockPort for createdAt / updatedAt', async () => {
    const fixedNow = new Date('2024-06-01T12:00:00Z')
    clock.set(fixedNow)

    await useCase.execute({ email: 'a@b.com', password: 'secret', profile: {} })

    const [user] = repo.all()
    expect(user.createdAt).toEqual(fixedNow)
    expect(user.updatedAt).toEqual(fixedNow)
  })
})
