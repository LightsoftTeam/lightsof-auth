import { describe, it, expect, beforeEach } from 'vitest'
import { RequestPasswordReset } from './request-password-reset.js'
import {
  FakeUserRepository,
  FakePasswordHasher,
  FakeEmailSender,
  FakeResetTokenRepository,
  FakeIdGenerator,
  FakeClock,
  makeUser,
} from './__fakes__/fakes.js'

describe('RequestPasswordReset', () => {
  let repo: FakeUserRepository
  let hasher: FakePasswordHasher
  let emailSender: FakeEmailSender
  let resetTokenRepo: FakeResetTokenRepository
  let idGen: FakeIdGenerator
  let clock: FakeClock
  let useCase: RequestPasswordReset

  beforeEach(() => {
    repo = new FakeUserRepository()
    hasher = new FakePasswordHasher()
    emailSender = new FakeEmailSender()
    resetTokenRepo = new FakeResetTokenRepository()
    idGen = new FakeIdGenerator()
    clock = new FakeClock()
    useCase = new RequestPasswordReset({
      userRepository: repo,
      passwordHasher: hasher,
      resetTokenRepository: resetTokenRepo,
      emailSender,
      idGenerator: idGen,
      clock,
    })
  })

  it('sends a reset email when user exists', async () => {
    repo.seed(makeUser({ email: 'a@b.com' }))

    await useCase.execute({ email: 'a@b.com' })

    expect(emailSender.sent).toHaveLength(1)
    expect(emailSender.sent[0].to).toBe('a@b.com')
  })

  it('stores a hashed token record when user exists', async () => {
    repo.seed(makeUser({ id: 'u-1', email: 'a@b.com' }))

    await useCase.execute({ email: 'a@b.com' })

    const rawToken = emailSender.sent[0].rawToken
    const record = await resetTokenRepo.findByHash(`hashed:${rawToken}`)
    expect(record).toBeDefined()
    expect(record?.userId).toBe('u-1')
    expect(record?.used).toBe(false)
  })

  it('stores raw token in email, hashed token in repo (never raw in repo)', async () => {
    repo.seed(makeUser({ email: 'a@b.com' }))

    await useCase.execute({ email: 'a@b.com' })

    const rawToken = emailSender.sent[0].rawToken
    // The raw token is what was emailed
    expect(rawToken).toBeDefined()
    // The repo should NOT have the raw token as the key
    const directLookup = await resetTokenRepo.findByHash(rawToken)
    expect(directLookup).toBeUndefined()
  })

  it('returns void and sends no email when user NOT found (no enumeration)', async () => {
    const result = await useCase.execute({ email: 'ghost@x.com' })

    expect(result).toBeUndefined()
    expect(emailSender.sent).toHaveLength(0)
  })

  it('sets expiry on the token record using ClockPort', async () => {
    const now = new Date('2024-01-01T00:00:00Z')
    clock.set(now)
    repo.seed(makeUser({ email: 'a@b.com' }))

    await useCase.execute({ email: 'a@b.com' })

    const rawToken = emailSender.sent[0].rawToken
    const record = await resetTokenRepo.findByHash(`hashed:${rawToken}`)
    expect(record?.expiresAt.getTime()).toBeGreaterThan(now.getTime())
  })

  it('uses IdGeneratorPort for token raw value', async () => {
    repo.seed(makeUser({ email: 'a@b.com' }))

    await useCase.execute({ email: 'a@b.com' })

    // idGen generates 'id-1', 'id-2', … The raw token should be one of them
    const rawToken = emailSender.sent[0].rawToken
    expect(rawToken).toMatch(/^id-\d+$/)
  })
})
