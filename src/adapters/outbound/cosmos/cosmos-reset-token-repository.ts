import type { Container } from '@azure/cosmos'
import type { ResetTokenRepositoryPort, ResetTokenRecord } from '../../../application/ports/outbound/reset-token-repository.port.js'

interface CosmosResetTokenItem {
  id: string
  tokenHash: string
  userId: string
  expiresAt: string
  used: boolean
  ttl?: number
}

function toItem(record: ResetTokenRecord): CosmosResetTokenItem {
  const expiresAt = record.expiresAt.toISOString()
  const nowMs = Date.now()
  const ttlSeconds = Math.max(1, Math.floor((record.expiresAt.getTime() - nowMs) / 1000))

  return {
    id: record.id,
    tokenHash: record.tokenHash,
    userId: record.userId,
    expiresAt,
    used: record.used,
    ttl: ttlSeconds,
  }
}

function fromItem(item: CosmosResetTokenItem): ResetTokenRecord {
  return {
    id: item.id,
    tokenHash: item.tokenHash,
    userId: item.userId,
    expiresAt: new Date(item.expiresAt),
    used: item.used,
  }
}

export class CosmosResetTokenRepository implements ResetTokenRepositoryPort {
  private readonly container: Container

  constructor(container: Container) {
    this.container = container
  }

  async save(record: ResetTokenRecord): Promise<void> {
    await this.container.items.upsert(toItem(record))
  }

  async findByHash(tokenHash: string): Promise<ResetTokenRecord | undefined> {
    const { resources } = await this.container.items
      .query<CosmosResetTokenItem>({
        query: 'SELECT * FROM c WHERE c.tokenHash = @tokenHash',
        parameters: [{ name: '@tokenHash', value: tokenHash }],
      })
      .fetchAll()

    const item = resources[0]
    return item !== undefined ? fromItem(item) : undefined
  }

  async invalidate(id: string): Promise<void> {
    try {
      const { resource } = await this.container.item(id, id).read<CosmosResetTokenItem>()
      if (resource !== undefined) {
        await this.container.items.upsert({ ...resource, used: true })
      }
    } catch (err: unknown) {
      if (isCosmosNotFound(err)) return
      throw err
    }
  }
}

function isCosmosNotFound(err: unknown): boolean {
  return (
    err !== null &&
    typeof err === 'object' &&
    'code' in err &&
    (err as { code: number }).code === 404
  )
}
