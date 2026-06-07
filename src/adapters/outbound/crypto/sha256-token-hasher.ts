import { createHmac, timingSafeEqual } from 'node:crypto'
import type { PasswordHasherPort } from '../../../application/ports/outbound/password-hasher.port.js'

/**
 * Deterministic HMAC-SHA256 token hasher.
 *
 * Used exclusively for reset-token hashing where bcrypt's random salt
 * would break findByHash lookups. Uses constant-time comparison to
 * prevent timing attacks.
 */
export class Sha256TokenHasher implements PasswordHasherPort {
  private readonly secret: string

  constructor(secret: string) {
    this.secret = secret
  }

  async hash(plain: string): Promise<string> {
    return createHmac('sha256', this.secret).update(plain).digest('hex')
  }

  async compare(plain: string, hash: string): Promise<boolean> {
    const expected = createHmac('sha256', this.secret).update(plain).digest('hex')
    const expectedBuf = Buffer.from(expected, 'hex')
    const actualBuf = Buffer.from(hash, 'hex')

    if (expectedBuf.length !== actualBuf.length) {
      return false
    }

    return timingSafeEqual(expectedBuf, actualBuf)
  }
}
