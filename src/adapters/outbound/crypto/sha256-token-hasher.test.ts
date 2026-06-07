import { describe, it, expect } from 'vitest'
import { Sha256TokenHasher } from './sha256-token-hasher.js'

describe('Sha256TokenHasher', () => {
  const secret = 'test-secret-key'
  const hasher = new Sha256TokenHasher(secret)

  it('produces a hex string of 64 characters (SHA-256)', async () => {
    const hash = await hasher.hash('my-token')
    expect(hash).toHaveLength(64)
    expect(hash).toMatch(/^[0-9a-f]+$/)
  })

  it('is deterministic — same input produces same hash', async () => {
    const h1 = await hasher.hash('my-token')
    const h2 = await hasher.hash('my-token')
    expect(h1).toBe(h2)
  })

  it('different inputs produce different hashes', async () => {
    const h1 = await hasher.hash('token-a')
    const h2 = await hasher.hash('token-b')
    expect(h1).not.toBe(h2)
  })

  it('different secrets produce different hashes', async () => {
    const hasherA = new Sha256TokenHasher('secret-a')
    const hasherB = new Sha256TokenHasher('secret-b')
    const h1 = await hasherA.hash('token')
    const h2 = await hasherB.hash('token')
    expect(h1).not.toBe(h2)
  })

  it('compare returns true for matching token', async () => {
    const hash = await hasher.hash('my-reset-token')
    const result = await hasher.compare('my-reset-token', hash)
    expect(result).toBe(true)
  })

  it('compare returns false for wrong token', async () => {
    const hash = await hasher.hash('correct-token')
    const result = await hasher.compare('wrong-token', hash)
    expect(result).toBe(false)
  })

  it('compare handles tampered hash gracefully', async () => {
    const result = await hasher.compare('token', 'deadbeef')
    expect(result).toBe(false)
  })
})
