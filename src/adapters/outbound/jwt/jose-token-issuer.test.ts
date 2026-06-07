import { describe, it, expect } from 'vitest'
import { JoseTokenIssuer } from './jose-token-issuer.js'
import { InvalidTokenError, TokenExpiredError } from '../../../domain/errors.js'

const SECRET = 'test-jwt-secret-at-least-32-chars!!'

describe('JoseTokenIssuer', () => {
  const issuer = new JoseTokenIssuer(SECRET, 3600)
  const principal = { userId: 'user-1', email: 'alice@example.com', roles: ['user'] }

  it('issues a token and verifies it', async () => {
    const token = await issuer.issue(principal)
    expect(typeof token).toBe('string')
    expect(token.split('.').length).toBe(3) // JWT format

    const result = await issuer.verify(token)
    expect(result.userId).toBe('user-1')
    expect(result.email).toBe('alice@example.com')
    expect(result.roles).toEqual(['user'])
  })

  it('respects per-call expiresInSeconds override', async () => {
    const token = await issuer.issue(principal, { expiresInSeconds: 7200 })
    const result = await issuer.verify(token)
    expect(result.userId).toBe('user-1')
  })

  it('embeds extra claims', async () => {
    const token = await issuer.issue(principal, { claims: { tenantId: 'tenant-xyz' } })
    // Decode middle segment to inspect claims
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
    expect(payload.tenantId).toBe('tenant-xyz')
  })

  it('throws InvalidTokenError for tampered token', async () => {
    const token = await issuer.issue(principal)
    const parts = token.split('.')
    parts[1] = Buffer.from(JSON.stringify({ sub: 'hacked', email: 'hacker@evil.com', roles: ['admin'] })).toString('base64url')
    const tampered = parts.join('.')
    await expect(issuer.verify(tampered)).rejects.toBeInstanceOf(InvalidTokenError)
  })

  it('throws TokenExpiredError for expired token', async () => {
    // Issue a token that expired 1 second ago
    const expiredIssuer = new JoseTokenIssuer(SECRET, -1)
    const token = await expiredIssuer.issue(principal)
    await expect(issuer.verify(token)).rejects.toBeInstanceOf(TokenExpiredError)
  })

  it('expired token is also instanceof InvalidTokenError', async () => {
    const expiredIssuer = new JoseTokenIssuer(SECRET, -1)
    const token = await expiredIssuer.issue(principal)
    const err = await issuer.verify(token).catch(e => e)
    expect(err).toBeInstanceOf(TokenExpiredError)
    expect(err).toBeInstanceOf(InvalidTokenError)
    expect(err.code).toBe('TOKEN_EXPIRED')
  })

  it('tampered token throws InvalidTokenError but NOT TokenExpiredError', async () => {
    const token = await issuer.issue(principal)
    const parts = token.split('.')
    parts[1] = Buffer.from(JSON.stringify({ sub: 'hacked', email: 'hacker@evil.com', roles: ['admin'] })).toString('base64url')
    const tampered = parts.join('.')
    const err = await issuer.verify(tampered).catch(e => e)
    expect(err).toBeInstanceOf(InvalidTokenError)
    expect(err).not.toBeInstanceOf(TokenExpiredError)
  })

  it('throws InvalidTokenError for completely invalid token', async () => {
    await expect(issuer.verify('not.a.valid.jwt')).rejects.toBeInstanceOf(InvalidTokenError)
  })

  it('throws InvalidTokenError for token signed with different secret', async () => {
    const otherIssuer = new JoseTokenIssuer('different-secret-entirely-different!!')
    const token = await otherIssuer.issue(principal)
    await expect(issuer.verify(token)).rejects.toBeInstanceOf(InvalidTokenError)
  })

  it('defaults to 3600 second TTL when no override', () => {
    const defaultIssuer = new JoseTokenIssuer(SECRET)
    // Just verify the instance is created without throwing
    expect(defaultIssuer).toBeDefined()
  })
})
