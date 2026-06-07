import { describe, it, expect, beforeEach } from 'vitest'
import { ListUsers } from './list-users.js'
import { FakeUserRepository, makeUser } from './__fakes__/fakes.js'
import { Email } from '../../domain/email.js'

describe('ListUsers', () => {
  let repo: FakeUserRepository
  let useCase: ListUsers

  beforeEach(() => {
    repo = new FakeUserRepository()
    useCase = new ListUsers({ userRepository: repo })
  })

  it('returns empty list when no users exist', async () => {
    const result = await useCase.execute()

    expect(result.users).toHaveLength(0)
    expect(result.nextCursor).toBeUndefined()
  })

  it('returns all users as public DTOs', async () => {
    repo.seed(makeUser({ id: 'u-1', email: 'a@b.com' }))
    repo.seed(makeUser({ id: 'u-2', email: 'c@d.com' }))

    const result = await useCase.execute()

    expect(result.users).toHaveLength(2)
    expect(result.users[0]).not.toHaveProperty('passwordHash')
    expect(result.users.map(u => u.email)).toContain('a@b.com')
  })

  it('passes cursor and limit to repository', async () => {
    for (let i = 1; i <= 5; i++) {
      repo.seed(makeUser({ id: `u-${i}`, email: Email.create(`user${i}@b.com`).value }))
    }

    const result = await useCase.execute({ limit: 2 })

    expect(result.users).toHaveLength(2)
    expect(result.nextCursor).toBeDefined()
  })

  it('returns nextCursor when more pages exist', async () => {
    for (let i = 1; i <= 3; i++) {
      repo.seed(makeUser({ id: `u-${i}`, email: Email.create(`user${i}@b.com`).value }))
    }

    const firstPage = await useCase.execute({ limit: 2 })
    expect(firstPage.nextCursor).toBe('2')

    const secondPage = await useCase.execute({ cursor: firstPage.nextCursor, limit: 2 })
    expect(secondPage.users).toHaveLength(1)
    expect(secondPage.nextCursor).toBeUndefined()
  })
})
