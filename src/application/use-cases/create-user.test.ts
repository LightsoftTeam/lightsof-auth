import { describe, it, expect, beforeEach } from 'vitest'
import { CreateUser } from './create-user.js'
import {
  FakeUserRepository,
  FakePasswordHasher,
  FakeIdGenerator,
  FakeClock,
  makeUser,
} from './__fakes__/fakes.js'
import { UserAlreadyExistsError } from '../../domain/errors.js'

describe('CreateUser (admin)', () => {
  let repo: FakeUserRepository
  let hasher: FakePasswordHasher
  let idGen: FakeIdGenerator
  let clock: FakeClock
  let useCase: CreateUser

  beforeEach(() => {
    repo = new FakeUserRepository()
    hasher = new FakePasswordHasher()
    idGen = new FakeIdGenerator()
    clock = new FakeClock()
    useCase = new CreateUser({ userRepository: repo, passwordHasher: hasher, idGenerator: idGen, clock })
  })

  it('creates a user with given roles', async () => {
    const result = await useCase.execute({ email: 'admin@b.com', password: 'pw', roles: ['admin'], profile: {} })

    expect(result.email).toBe('admin@b.com')
    expect(result.roles).toEqual(['admin'])
    expect(repo.size()).toBe(1)
  })

  it('does NOT return password hash', async () => {
    const result = await useCase.execute({ email: 'a@b.com', password: 'pw', profile: {} })

    expect(result).not.toHaveProperty('passwordHash')
  })

  it('hashes the password', async () => {
    await useCase.execute({ email: 'a@b.com', password: 'mypassword', profile: {} })

    const [user] = repo.all()
    expect(user.passwordHash).toBe('hashed:mypassword')
  })

  it('throws UserAlreadyExistsError on duplicate email', async () => {
    repo.seed(makeUser({ email: 'a@b.com' }))

    await expect(useCase.execute({ email: 'a@b.com', password: 'pw', profile: {} }))
      .rejects.toThrow(UserAlreadyExistsError)
  })

  it('assigns default roles when none provided', async () => {
    const result = await useCase.execute({ email: 'a@b.com', password: 'pw', profile: {} })

    expect(result.roles).toEqual(['user'])
  })
})
