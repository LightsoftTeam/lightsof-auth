import { describe, it, expect, beforeEach } from 'vitest'
import { DeleteUser } from './delete-user.js'
import { FakeUserRepository, FakeClock, makeUser } from './__fakes__/fakes.js'
import { UserNotFoundError } from '../../domain/errors.js'

describe('DeleteUser (soft delete)', () => {
  let repo: FakeUserRepository
  let clock: FakeClock
  let useCase: DeleteUser

  beforeEach(() => {
    repo = new FakeUserRepository()
    clock = new FakeClock(new Date('2024-03-10T12:00:00Z'))
    useCase = new DeleteUser({ userRepository: repo, clock })
  })

  it('throws UserNotFoundError when user does not exist', async () => {
    await expect(useCase.execute('missing-id'))
      .rejects.toThrow(UserNotFoundError)
  })

  it('soft-deletes: stamps deletedAt with the clock time', async () => {
    repo.seed(makeUser({ id: 'u-1' }))

    await useCase.execute('u-1')

    const stored = repo.rawById('u-1')
    expect(stored?.deletedAt).toEqual(new Date('2024-03-10T12:00:00Z'))
    expect(stored?.isDeleted).toBe(true)
  })

  it('hides the deleted user from queries but keeps the record', async () => {
    repo.seed(makeUser({ id: 'u-1' }))

    await useCase.execute('u-1')

    expect(await repo.findById('u-1')).toBeUndefined()
    expect(repo.size()).toBe(0)
    expect(repo.rawById('u-1')).toBeDefined()
  })

  it('throws UserNotFoundError when deleting an already-deleted user', async () => {
    repo.seed(makeUser({ id: 'u-1' }))
    await useCase.execute('u-1')

    await expect(useCase.execute('u-1')).rejects.toThrow(UserNotFoundError)
  })

  it('returns void on success', async () => {
    repo.seed(makeUser({ id: 'u-1' }))

    const result = await useCase.execute('u-1')

    expect(result).toBeUndefined()
  })
})
