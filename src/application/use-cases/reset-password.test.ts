import { describe, it, expect, beforeEach } from 'vitest'
import { ResetPassword } from './reset-password.js'
import {
  FakeUserRepository,
  FakePasswordHasher,
  FakeResetTokenRepository,
  FakeClock,
  makeUser,
} from './__fakes__/fakes.js'
import { InvalidResetTokenError } from '../../domain/errors.js'

describe('ResetPassword', () => {
  let repo: FakeUserRepository
  let hasher: FakePasswordHasher
  let resetTokenRepo: FakeResetTokenRepository
  let clock: FakeClock
  let useCase: ResetPassword

  const NOW = new Date('2024-01-01T12:00:00Z')
  const FUTURE = new Date('2024-01-01T13:00:00Z')
  const PAST = new Date('2024-01-01T11:00:00Z')

  beforeEach(() => {
    repo = new FakeUserRepository()
    hasher = new FakePasswordHasher()
    resetTokenRepo = new FakeResetTokenRepository()
    clock = new FakeClock(NOW)
    useCase = new ResetPassword({ userRepository: repo, passwordHasher: hasher, resetTokenRepository: resetTokenRepo, clock })
  })

  it('resets password successfully for a valid token', async () => {
    const user = makeUser({ id: 'u-1' })
    repo.seed(user)
    resetTokenRepo.seedToken('u-1', 'mytoken', FUTURE)

    await useCase.execute({ rawToken: 'mytoken', newPassword: 'newpass' })

    const saved = await repo.findById('u-1')
    expect(saved?.passwordHash).toBe('hashed:newpass')
  })

  it('invalidates the token after use (single-use)', async () => {
    const user = makeUser({ id: 'u-1' })
    repo.seed(user)
    resetTokenRepo.seedToken('u-1', 'mytoken', FUTURE)

    await useCase.execute({ rawToken: 'mytoken', newPassword: 'newpass' })

    const record = await resetTokenRepo.findByHash('hashed:mytoken')
    expect(record?.used).toBe(true)
  })

  it('throws InvalidResetTokenError when token not found', async () => {
    await expect(useCase.execute({ rawToken: 'badtoken', newPassword: 'pw' }))
      .rejects.toThrow(InvalidResetTokenError)
  })

  it('throws InvalidResetTokenError when token has expired', async () => {
    const user = makeUser({ id: 'u-1' })
    repo.seed(user)
    resetTokenRepo.seedToken('u-1', 'mytoken', PAST) // expired

    await expect(useCase.execute({ rawToken: 'mytoken', newPassword: 'pw' }))
      .rejects.toThrow(InvalidResetTokenError)
  })

  it('throws InvalidResetTokenError when token is already used', async () => {
    const user = makeUser({ id: 'u-1' })
    repo.seed(user)
    resetTokenRepo.seedToken('u-1', 'mytoken', FUTURE, true) // used=true

    await expect(useCase.execute({ rawToken: 'mytoken', newPassword: 'pw' }))
      .rejects.toThrow(InvalidResetTokenError)
  })

  it('throws InvalidResetTokenError when user no longer exists', async () => {
    // Token exists but orphaned (user deleted)
    resetTokenRepo.seedToken('deleted-user', 'mytoken', FUTURE)

    await expect(useCase.execute({ rawToken: 'mytoken', newPassword: 'pw' }))
      .rejects.toThrow(InvalidResetTokenError)
  })

  it('uses ClockPort to check expiry', async () => {
    const user = makeUser({ id: 'u-1' })
    repo.seed(user)
    // Token expires exactly at NOW — we check `<=` so this should be invalid
    resetTokenRepo.seedToken('u-1', 'mytoken', NOW)

    await expect(useCase.execute({ rawToken: 'mytoken', newPassword: 'pw' }))
      .rejects.toThrow(InvalidResetTokenError)
  })
})
