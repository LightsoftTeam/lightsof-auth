import { describe, it, expect } from 'vitest'
import { CryptoIdGenerator } from './crypto-id-generator.js'

describe('CryptoIdGenerator', () => {
  const generator = new CryptoIdGenerator()

  it('returns a UUID v4 string', () => {
    const id = generator.generate()
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it('generates unique IDs', () => {
    const ids = new Set(Array.from({ length: 100 }, () => generator.generate()))
    expect(ids.size).toBe(100)
  })
})
