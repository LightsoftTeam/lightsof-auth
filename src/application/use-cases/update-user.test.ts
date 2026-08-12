import { describe, it, expect, beforeEach } from 'vitest'
import { UpdateUser } from './update-user.js'
import {
  FakeUserRepository,
  FakePasswordHasher,
  FakeClock,
  makeUser,
} from './__fakes__/fakes.js'
import { UserAlreadyExistsError, UserNotFoundError } from '../../domain/errors.js'
import { User } from '../../domain/user.js'
import { Email } from '../../domain/email.js'

describe('UpdateUser', () => {
  let repo: FakeUserRepository
  let hasher: FakePasswordHasher
  let clock: FakeClock
  let useCase: UpdateUser

  beforeEach(() => {
    repo = new FakeUserRepository()
    hasher = new FakePasswordHasher()
    clock = new FakeClock()
    useCase = new UpdateUser({ userRepository: repo, passwordHasher: hasher, clock })
  })

  it('throws UserNotFoundError when user does not exist', async () => {
    await expect(useCase.execute({ id: 'missing', roles: ['admin'] }))
      .rejects.toThrow(UserNotFoundError)
  })

  it('updates roles and returns updated public user', async () => {
    repo.seed(makeUser({ id: 'u-1', email: 'a@b.com', roles: ['user'] }))

    const result = await useCase.execute({ id: 'u-1', roles: ['admin'] })

    expect(result.roles).toEqual(['admin'])
    expect(result.email).toBe('a@b.com')
  })

  it('updates password hash when password is provided', async () => {
    repo.seed(makeUser({ id: 'u-1', passwordHash: 'hashed:old' }))

    await useCase.execute({ id: 'u-1', password: 'newpassword' })

    const saved = await repo.findById('u-1')
    expect(saved?.passwordHash).toBe('hashed:newpassword')
  })

  it('can update both roles and password in one call', async () => {
    repo.seed(makeUser({ id: 'u-1', roles: ['user'], passwordHash: 'hashed:old' }))

    const result = await useCase.execute({ id: 'u-1', roles: ['admin'], password: 'newpw' })

    expect(result.roles).toEqual(['admin'])
    const saved = await repo.findById('u-1')
    expect(saved?.passwordHash).toBe('hashed:newpw')
  })

  it('persists the updated user', async () => {
    repo.seed(makeUser({ id: 'u-1', roles: ['user'] }))

    await useCase.execute({ id: 'u-1', roles: ['editor'] })

    const saved = await repo.findById('u-1')
    expect(saved?.roles).toContain('editor')
  })

  it('uses ClockPort for updatedAt', async () => {
    const laterDate = new Date('2025-01-01T00:00:00Z')
    clock.set(laterDate)
    repo.seed(makeUser({ id: 'u-1' }))

    await useCase.execute({ id: 'u-1', roles: ['admin'] })

    const saved = await repo.findById('u-1')
    expect(saved?.updatedAt).toEqual(laterDate)
  })

  it('disables a user when status is set to disabled', async () => {
    repo.seed(makeUser({ id: 'u-1', status: 'active' }))

    await useCase.execute({ id: 'u-1', status: 'disabled' })

    const saved = await repo.findById('u-1')
    expect(saved?.status).toBe('disabled')
  })

  it('re-enables a disabled user when status is set to active', async () => {
    repo.seed(makeUser({ id: 'u-1', status: 'disabled' }))

    await useCase.execute({ id: 'u-1', status: 'active' })

    const saved = await repo.findById('u-1')
    expect(saved?.status).toBe('active')
  })

  it('marks email as verified and stamps emailVerifiedAt', async () => {
    const verifyTime = new Date('2025-02-02T00:00:00Z')
    clock.set(verifyTime)
    repo.seed(makeUser({ id: 'u-1', emailVerified: false }))

    await useCase.execute({ id: 'u-1', emailVerified: true })

    const saved = await repo.findById('u-1')
    expect(saved?.emailVerified).toBe(true)
    expect(saved?.emailVerifiedAt).toEqual(verifyTime)
  })

  it('updates the email and resets emailVerified/emailVerifiedAt', async () => {
    repo.seed(makeUser({
      id: 'u-1',
      email: 'old@b.com',
      emailVerified: true,
      emailVerifiedAt: new Date('2024-06-01T00:00:00Z'),
    }))

    const result = await useCase.execute({ id: 'u-1', email: 'new@b.com' })

    expect(result.email).toBe('new@b.com')
    const saved = await repo.findById('u-1')
    expect(saved?.email.value).toBe('new@b.com')
    expect(saved?.emailVerified).toBe(false)
    expect(saved?.emailVerifiedAt).toBeNull()
  })

  it('keeps emailVerified true when emailVerified: true is passed alongside the new email', async () => {
    const verifyTime = new Date('2025-03-03T00:00:00Z')
    clock.set(verifyTime)
    repo.seed(makeUser({ id: 'u-1', email: 'old@b.com', emailVerified: false }))

    await useCase.execute({ id: 'u-1', email: 'new@b.com', emailVerified: true })

    const saved = await repo.findById('u-1')
    expect(saved?.email.value).toBe('new@b.com')
    expect(saved?.emailVerified).toBe(true)
    expect(saved?.emailVerifiedAt).toEqual(verifyTime)
  })

  it('is a no-op when the email is set to its current value (case-insensitive)', async () => {
    const verifiedAt = new Date('2024-06-01T00:00:00Z')
    repo.seed(makeUser({ id: 'u-1', email: 'same@b.com', emailVerified: true, emailVerifiedAt: verifiedAt }))

    await useCase.execute({ id: 'u-1', email: 'SAME@b.com' })

    const saved = await repo.findById('u-1')
    expect(saved?.emailVerified).toBe(true)
    expect(saved?.emailVerifiedAt).toEqual(verifiedAt)
  })

  it('throws UserAlreadyExistsError when another user already has the target email', async () => {
    repo.seed(makeUser({ id: 'u-1', email: 'mine@b.com' }))
    repo.seed(makeUser({ id: 'u-2', email: 'taken@b.com' }))

    await expect(useCase.execute({ id: 'u-1', email: 'taken@b.com' }))
      .rejects.toThrow(UserAlreadyExistsError)
  })

  it('replaces the profile (full replace)', async () => {
    type Profile = { firstName: string; lastName: string }
    const typedRepo = new FakeUserRepository<Profile>()
    const typedCase = new UpdateUser<Profile>({ userRepository: typedRepo, passwordHasher: hasher, clock })
    typedRepo.seed(
      User.create<Profile>({
        id: 'u-1',
        email: Email.create('a@b.com'),
        passwordHash: 'hashed:secret',
        roles: ['user'],
        profile: { firstName: 'Ada', lastName: 'Lovelace' },
        createdAt: new Date('2024-01-01T00:00:00Z'),
        updatedAt: new Date('2024-01-01T00:00:00Z'),
      }),
    )

    await typedCase.execute({ id: 'u-1', profile: { firstName: 'Grace', lastName: 'Hopper' } })

    const saved = await typedRepo.findById('u-1')
    expect(saved?.profile).toEqual({ firstName: 'Grace', lastName: 'Hopper' })
  })
})
