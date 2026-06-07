import { describe, it, expect, beforeEach, vi } from 'vitest'
import type { Container } from '@azure/cosmos'
import { CosmosResetTokenRepository } from './cosmos-reset-token-repository.js'
import type { ResetTokenRecord } from '../../../application/ports/outbound/reset-token-repository.port.js'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeRecord(overrides: Partial<ResetTokenRecord> = {}): ResetTokenRecord {
  return {
    id: 'rec-1',
    tokenHash: 'hash-abc123',
    userId: 'user-1',
    expiresAt: new Date(Date.now() + 3600 * 1000),
    used: false,
    ...overrides,
  }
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
    })),
    items: {
      upsert: vi.fn(async (item: Record<string, unknown>) => {
        store[item['id'] as string] = item
      }),
      query: vi.fn((spec: { query: string; parameters?: Array<{ name: string; value: unknown }> }) => ({
        fetchAll: vi.fn(async () => {
          const hashParam = spec.parameters?.find((p) => p.name === '@tokenHash')?.value
          if (hashParam !== undefined) {
            const results = Object.values(store).filter(
              (item) => (item as Record<string, unknown>)['tokenHash'] === hashParam,
            )
            return { resources: results }
          }
          return { resources: Object.values(store) }
        }),
      })),
    },
  } as unknown as Container

  return container
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('CosmosResetTokenRepository', () => {
  let container: Container
  let repo: CosmosResetTokenRepository

  beforeEach(() => {
    container = makeContainer()
    repo = new CosmosResetTokenRepository(container)
  })

  it('saves and finds a record by hash', async () => {
    const record = makeRecord()
    await repo.save(record)

    const found = await repo.findByHash('hash-abc123')
    expect(found).toBeDefined()
    expect(found!.id).toBe('rec-1')
    expect(found!.userId).toBe('user-1')
    expect(found!.used).toBe(false)
  })

  it('returns undefined when record not found by hash', async () => {
    const found = await repo.findByHash('nonexistent-hash')
    expect(found).toBeUndefined()
  })

  it('invalidate marks the record as used', async () => {
    const record = makeRecord()
    await repo.save(record)

    await repo.invalidate('rec-1')

    const found = await repo.findByHash('hash-abc123')
    expect(found!.used).toBe(true)
  })

  it('invalidate is idempotent for nonexistent ids', async () => {
    await expect(repo.invalidate('nonexistent-rec')).resolves.toBeUndefined()
  })

  it('stores expiresAt as ISO string and rehydrates as Date', async () => {
    const expiresAt = new Date('2025-01-01T12:00:00Z')
    const record = makeRecord({ expiresAt })
    await repo.save(record)

    const found = await repo.findByHash('hash-abc123')
    expect(found!.expiresAt).toBeInstanceOf(Date)
    expect(found!.expiresAt.toISOString()).toBe('2025-01-01T12:00:00.000Z')
  })

  it('saves with a TTL field for Cosmos auto-expiry', async () => {
    const record = makeRecord()
    await repo.save(record)
    const upsertArg = vi.mocked(container.items.upsert).mock.calls[0][0] as Record<string, unknown>
    expect(typeof upsertArg['ttl']).toBe('number')
    expect((upsertArg['ttl'] as number)).toBeGreaterThan(0)
  })
})
