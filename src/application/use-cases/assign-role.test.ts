import { describe, it, expect, beforeEach } from 'vitest'
import { AssignRole } from './assign-role.js'
import { FakeUserRepository, FakeClock, makeUser } from './__fakes__/fakes.js'
import { UserNotFoundError } from '../../domain/errors.js'

describe('AssignRole', () => {
  let repo: FakeUserRepository
  let clock: FakeClock
  let useCase: AssignRole

  beforeEach(() => {
    repo = new FakeUserRepository()
    clock = new FakeClock()
    useCase = new AssignRole({ userRepository: repo, clock })
  })

  it('throws UserNotFoundError when user does not exist', async () => {
    await expect(useCase.execute('missing', 'admin'))
      .rejects.toThrow(UserNotFoundError)
  })

  it('adds the role to the user', async () => {
    repo.seed(makeUser({ id: 'u-1', roles: ['user'] }))

    const result = await useCase.execute('u-1', 'admin')

    expect(result.roles).toContain('admin')
    expect(result.roles).toContain('user')
  })

  it('does not duplicate an already-present role', async () => {
    repo.seed(makeUser({ id: 'u-1', roles: ['user', 'admin'] }))

    const result = await useCase.execute('u-1', 'admin')

    expect(result.roles.filter(r => r === 'admin')).toHaveLength(1)
  })

  it('persists the updated user', async () => {
    repo.seed(makeUser({ id: 'u-1', roles: ['user'] }))

    await useCase.execute('u-1', 'editor')

    const saved = await repo.findById('u-1')
    expect(saved?.roles).toContain('editor')
  })

  it('uses ClockPort for updatedAt', async () => {
    const laterDate = new Date('2025-06-01T00:00:00Z')
    clock.set(laterDate)
    repo.seed(makeUser({ id: 'u-1' }))

    await useCase.execute('u-1', 'admin')

    const saved = await repo.findById('u-1')
    expect(saved?.updatedAt).toEqual(laterDate)
  })

  it('uses immutable User.withRole (original user is unchanged)', async () => {
    const original = makeUser({ id: 'u-1', roles: ['user'] })
    repo.seed(original)

    await useCase.execute('u-1', 'admin')

    // The original in-memory reference is still the old one
    expect(original.roles).toEqual(['user'])
  })
})
