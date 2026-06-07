import { describe, it, expect, beforeEach } from 'vitest'
import { LoginUser } from './login-user.js'
import {
  FakeUserRepository,
  FakePasswordHasher,
  FakeTokenIssuer,
  FakeClock,
  makeUser,
} from './__fakes__/fakes.js'
import {
  InvalidCredentialsError,
  AccountDisabledError,
  EmailNotVerifiedError,
} from '../../domain/errors.js'

describe('LoginUser', () => {
  let repo: FakeUserRepository
  let hasher: FakePasswordHasher
  let tokenIssuer: FakeTokenIssuer
  let clock: FakeClock
  let useCase: LoginUser

  beforeEach(() => {
    repo = new FakeUserRepository()
    hasher = new FakePasswordHasher()
    tokenIssuer = new FakeTokenIssuer()
    clock = new FakeClock()
    useCase = new LoginUser({ userRepository: repo, passwordHasher: hasher, tokenIssuer, clock })
  })

  it('returns token and public user on valid credentials', async () => {
    repo.seed(makeUser({ email: 'a@b.com', passwordHash: 'hashed:correct' }))

    const result = await useCase.execute({ email: 'a@b.com', password: 'correct' })

    expect(result.token).toBeDefined()
    expect(result.user.email).toBe('a@b.com')
    expect(result.user).not.toHaveProperty('passwordHash')
  })

  it('throws InvalidCredentialsError when user not found', async () => {
    await expect(useCase.execute({ email: 'ghost@b.com', password: 'any' }))
      .rejects.toThrow(InvalidCredentialsError)
  })

  it('throws InvalidCredentialsError on wrong password', async () => {
    repo.seed(makeUser({ email: 'a@b.com', passwordHash: 'hashed:correct' }))

    await expect(useCase.execute({ email: 'a@b.com', password: 'wrong' }))
      .rejects.toThrow(InvalidCredentialsError)
  })

  it('issues token with correct principal', async () => {
    const user = makeUser({ id: 'u-1', email: 'a@b.com', roles: ['admin'], passwordHash: 'hashed:pass' })
    repo.seed(user)

    const result = await useCase.execute({ email: 'a@b.com', password: 'pass' })
    const principal = await tokenIssuer.verify(result.token)

    expect(principal.userId).toBe('u-1')
    expect(principal.email).toBe('a@b.com')
    expect(principal.roles).toContain('admin')
  })

  it('still runs hasher when user not found (prevents timing enumeration)', async () => {
    // We can only verify the use case does NOT throw early without calling hasher.
    // The fake hasher always returns false for the dummy hash, so InvalidCredentialsError is thrown.
    const spy: string[] = []
    const spyHasher: typeof hasher = {
      hash: async (p) => { spy.push(`hash:${p}`); return `hashed:${p}` },
      compare: async (p, h) => { spy.push(`compare:${p}`); return h === `hashed:${p}` },
    }
    const uc = new LoginUser({ userRepository: repo, passwordHasher: spyHasher, tokenIssuer, clock })

    await expect(uc.execute({ email: 'ghost@x.com', password: 'p' })).rejects.toThrow(InvalidCredentialsError)
    expect(spy.some(s => s.startsWith('compare:'))).toBe(true)
  })

  it('returns user roles in result', async () => {
    repo.seed(makeUser({ email: 'a@b.com', roles: ['admin', 'editor'], passwordHash: 'hashed:pw' }))

    const result = await useCase.execute({ email: 'a@b.com', password: 'pw' })

    expect(result.user.roles).toContain('admin')
    expect(result.user.roles).toContain('editor')
  })

  // -------------------------------------------------------------------------
  // Account-state enforcement (only AFTER a correct password)
  // -------------------------------------------------------------------------

  it('rejects a disabled user with AccountDisabledError after a correct password', async () => {
    repo.seed(makeUser({ email: 'a@b.com', passwordHash: 'hashed:correct', status: 'disabled' }))

    await expect(useCase.execute({ email: 'a@b.com', password: 'correct' }))
      .rejects.toThrow(AccountDisabledError)
  })

  it('wrong password on a disabled user still throws InvalidCredentialsError (no enumeration)', async () => {
    repo.seed(makeUser({ email: 'a@b.com', passwordHash: 'hashed:correct', status: 'disabled' }))

    await expect(useCase.execute({ email: 'a@b.com', password: 'wrong' }))
      .rejects.toThrow(InvalidCredentialsError)
  })

  it('rejects an unverified user with EmailNotVerifiedError when requireVerifiedEmail is set', async () => {
    repo.seed(makeUser({ email: 'a@b.com', passwordHash: 'hashed:correct', emailVerified: false }))
    const uc = new LoginUser(
      { userRepository: repo, passwordHasher: hasher, tokenIssuer, clock },
      { requireVerifiedEmail: true },
    )

    await expect(uc.execute({ email: 'a@b.com', password: 'correct' }))
      .rejects.toThrow(EmailNotVerifiedError)
  })

  it('allows a verified user when requireVerifiedEmail is set', async () => {
    repo.seed(makeUser({ email: 'a@b.com', passwordHash: 'hashed:correct', emailVerified: true }))
    const uc = new LoginUser(
      { userRepository: repo, passwordHasher: hasher, tokenIssuer, clock },
      { requireVerifiedEmail: true },
    )

    const result = await uc.execute({ email: 'a@b.com', password: 'correct' })
    expect(result.token).toBeDefined()
  })

  it('does NOT check email verification by default', async () => {
    repo.seed(makeUser({ email: 'a@b.com', passwordHash: 'hashed:correct', emailVerified: false }))

    const result = await useCase.execute({ email: 'a@b.com', password: 'correct' })
    expect(result.token).toBeDefined()
  })

  it('records lastLoginAt and persists it on successful login', async () => {
    const loginTime = new Date('2024-03-15T10:00:00Z')
    clock.set(loginTime)
    repo.seed(makeUser({ id: 'u-1', email: 'a@b.com', passwordHash: 'hashed:correct' }))

    const result = await useCase.execute({ email: 'a@b.com', password: 'correct' })

    expect(result.user.lastLoginAt).toEqual(loginTime)
    const saved = await repo.findById('u-1')
    expect(saved?.lastLoginAt).toEqual(loginTime)
  })
})
