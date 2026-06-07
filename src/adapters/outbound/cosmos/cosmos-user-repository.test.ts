import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Container } from '@azure/cosmos'
import { CosmosUserRepository } from './cosmos-user-repository.js'
import { Email } from '../../../domain/email.js'
import { User } from '../../../domain/user.js'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeUser(overrides: { id?: string; email?: string } = {}): User {
  const email = Email.create(overrides.email ?? 'alice@example.com')
  return User.create({
    id: overrides.id ?? 'user-1',
    email,
    passwordHash: 'hashed:secret',
    roles: ['user'],
    profile: {},
    createdAt: new Date('2024-01-01T00:00:00Z'),
    updatedAt: new Date('2024-01-01T00:00:00Z'),
  })
}

function makeContainer(): Container {
  const store: Record<string, unknown> = {}

  const container = {
    item: vi.fn((id: string) => ({
      read: vi.fn(async () => {
        const resource = store[id]
        if (resource === undefined) {
          const err = new Error('Not found') as Error & { code: number }
          err.code = 404
          throw err
        }
        return { resource }
      }),
      delete: vi.fn(async () => {
        if (!(id in store)) {
          const err = new Error('Not found') as Error & { code: number }
          err.code = 404
          throw err
        }
        delete store[id]
      }),
    })),
    items: {
      upsert: vi.fn(async (item: Record<string, unknown>) => {
        store[item['id'] as string] = item
      }),
      query: vi.fn((spec: { query: string; parameters?: Array<{ name: string; value: unknown }> }, _options?: unknown) => {
        // Honor the soft-delete predicate emitted by the repository.
        const excludeDeleted = spec.query.includes('deletedAt')
        const visible = (): unknown[] =>
          Object.values(store).filter(
            (item) =>
              !excludeDeleted || ((item as Record<string, unknown>)['deletedAt'] ?? null) === null,
          )
        return {
          fetchAll: vi.fn(async () => {
            const emailParam = spec.parameters?.find((p) => p.name === '@email')?.value
            if (emailParam !== undefined) {
              const results = visible().filter(
                (item) => (item as Record<string, unknown>)['email'] === emailParam,
              )
              return { resources: results }
            }
            return { resources: visible() }
          }),
          fetchNext: vi.fn(async () => ({ resources: visible(), continuationToken: undefined })),
        }
      }),
    },
  } as unknown as Container

  return container
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('CosmosUserRepository', () => {
  let container: Container
  let repo: CosmosUserRepository

  beforeEach(() => {
    container = makeContainer()
    repo = new CosmosUserRepository(container)
  })

  it('saves and finds a user by id', async () => {
    const user = makeUser()
    await repo.save(user)

    const found = await repo.findById('user-1')
    expect(found).toBeDefined()
    expect(found!.id).toBe('user-1')
    expect(found!.email.value).toBe('alice@example.com')
    expect(found!.roles).toContain('user')
  })

  it('returns undefined when user not found by id', async () => {
    const found = await repo.findById('nonexistent')
    expect(found).toBeUndefined()
  })

  it('finds user by email', async () => {
    const user = makeUser()
    await repo.save(user)

    const email = Email.create('alice@example.com')
    const found = await repo.findByEmail(email)
    expect(found).toBeDefined()
    expect(found!.id).toBe('user-1')
  })

  it('returns undefined when user not found by email', async () => {
    const email = Email.create('nobody@example.com')
    const found = await repo.findByEmail(email)
    expect(found).toBeUndefined()
  })

  it('hides a soft-deleted user from findById', async () => {
    await repo.save(makeUser())
    await repo.save(makeUser().markDeleted(new Date('2024-03-10T12:00:00Z')))

    const found = await repo.findById('user-1')
    expect(found).toBeUndefined()
  })

  it('hides a soft-deleted user from findByEmail', async () => {
    await repo.save(makeUser().markDeleted(new Date('2024-03-10T12:00:00Z')))

    const found = await repo.findByEmail(Email.create('alice@example.com'))
    expect(found).toBeUndefined()
  })

  it('persists the deletedAt timestamp on the stored item', async () => {
    const deletedAt = new Date('2024-03-10T12:00:00Z')
    await repo.save(makeUser().markDeleted(deletedAt))

    const upsert = (container.items.upsert as unknown as { mock: { calls: unknown[][] } }).mock
    const lastItem = upsert.calls.at(-1)?.[0] as Record<string, unknown>
    expect(lastItem['deletedAt']).toBe(deletedAt.toISOString())
  })

  it('lists users', async () => {
    await repo.save(makeUser({ id: 'user-1', email: 'a@example.com' }))
    await repo.save(makeUser({ id: 'user-2', email: 'b@example.com' }))

    const page = await repo.list({ limit: 10 })
    expect(page.items.length).toBe(2)
    expect(page.nextCursor).toBeUndefined()
  })

  it('excludes soft-deleted users from list', async () => {
    await repo.save(makeUser({ id: 'user-1', email: 'a@example.com' }))
    await repo.save(
      makeUser({ id: 'user-2', email: 'b@example.com' }).markDeleted(new Date('2024-03-10T12:00:00Z')),
    )

    const page = await repo.list({ limit: 10 })
    expect(page.items.map((u) => u.id)).toEqual(['user-1'])
  })

  it('returns list with undefined nextCursor when no more pages', async () => {
    await repo.save(makeUser())
    const page = await repo.list({ limit: 10 })
    expect(page.nextCursor).toBeUndefined()
  })

  it('persists and reads back profile and account-state fields', async () => {
    interface Profile { firstName: string; lastName: string }
    const typedRepo = new CosmosUserRepository<Profile>(container)
    const verifiedAt = new Date('2024-02-02T00:00:00Z')
    const lastLogin = new Date('2024-03-03T00:00:00Z')
    const user = User.create<Profile>({
      id: 'user-9',
      email: Email.create('typed@example.com'),
      passwordHash: 'hashed:secret',
      roles: ['user'],
      profile: { firstName: 'Ada', lastName: 'Lovelace' },
      status: 'disabled',
      emailVerified: true,
      emailVerifiedAt: verifiedAt,
      lastLoginAt: lastLogin,
      createdAt: new Date('2024-01-01T00:00:00Z'),
      updatedAt: new Date('2024-01-01T00:00:00Z'),
    })

    await typedRepo.save(user)
    const found = await typedRepo.findById('user-9')

    expect(found?.profile).toEqual({ firstName: 'Ada', lastName: 'Lovelace' })
    expect(found?.status).toBe('disabled')
    expect(found?.emailVerified).toBe(true)
    expect(found?.emailVerifiedAt).toEqual(verifiedAt)
    expect(found?.lastLoginAt).toEqual(lastLogin)
  })

  it('upserts (updates) existing user', async () => {
    const user = makeUser()
    await repo.save(user)

    const updated = user.withRole('admin', new Date())
    await repo.save(updated)

    const found = await repo.findById('user-1')
    expect(found!.roles).toContain('admin')
  })
})
