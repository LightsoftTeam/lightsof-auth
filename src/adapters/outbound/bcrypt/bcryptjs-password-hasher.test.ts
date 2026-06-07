import { describe, it, expect } from 'vitest'
import { BcryptjsPasswordHasher } from './bcryptjs-password-hasher.js'

describe('BcryptjsPasswordHasher', () => {
  // Use cost 4 for fast tests
  const hasher = new BcryptjsPasswordHasher(4)

  it('produces a bcrypt hash starting with $2a$ or $2b$', async () => {
    const hash = await hasher.hash('secret')
    expect(hash).toMatch(/^\$2[ab]\$/)
  })

  it('returns different hashes for the same plain text (random salt)', async () => {
    const h1 = await hasher.hash('secret')
    const h2 = await hasher.hash('secret')
    expect(h1).not.toBe(h2)
  })

  it('compare returns true for matching password', async () => {
    const hash = await hasher.hash('my-password')
    const result = await hasher.compare('my-password', hash)
    expect(result).toBe(true)
  })

  it('compare returns false for wrong password', async () => {
    const hash = await hasher.hash('correct')
    const result = await hasher.compare('wrong', hash)
    expect(result).toBe(false)
  })

  it('uses the configured rounds', async () => {
    const hasher4 = new BcryptjsPasswordHasher(4)
    const hash = await hasher4.hash('rounds-test')
    // bcryptjs encodes rounds in the hash string: $2a$04$...
    expect(hash).toMatch(/^\$2[ab]\$04\$/)
  })
})
