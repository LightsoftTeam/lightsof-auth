import { describe, it, expect, beforeEach } from 'vitest'
import { VerifyToken } from './verify-token.js'
import { FakeTokenIssuer } from './__fakes__/fakes.js'
import { InvalidTokenError, TokenExpiredError } from '../../domain/errors.js'

describe('VerifyToken', () => {
  let tokenIssuer: FakeTokenIssuer
  let useCase: VerifyToken

  beforeEach(() => {
    tokenIssuer = new FakeTokenIssuer()
    useCase = new VerifyToken({ tokenIssuer })
  })

  it('returns principal for a valid token', async () => {
    const principal = { userId: 'u-1', email: 'a@b.com', roles: ['user'] }
    const token = await tokenIssuer.issue(principal)

    const result = await useCase.execute(token)

    expect(result.principal.userId).toBe('u-1')
    expect(result.principal.email).toBe('a@b.com')
    expect(result.principal.roles).toContain('user')
  })

  it('throws InvalidTokenError for an unknown/tampered token', async () => {
    await expect(useCase.execute('bad-token'))
      .rejects.toThrow(InvalidTokenError)
  })

  it('throws InvalidTokenError (not the raw adapter error) on failure', async () => {
    const err = await useCase.execute('tampered').catch(e => e)

    expect(err).toBeInstanceOf(InvalidTokenError)
    expect(err.code).toBe('INVALID_TOKEN')
  })

  it('surfaces TokenExpiredError through the use case unchanged', async () => {
    tokenIssuer.setNextVerifyError(new TokenExpiredError())
    const err = await useCase.execute('any-token').catch(e => e)

    expect(err).toBeInstanceOf(TokenExpiredError)
    expect(err).toBeInstanceOf(InvalidTokenError)
    expect(err.code).toBe('TOKEN_EXPIRED')
  })

  it('expired token is instanceof InvalidTokenError at use-case boundary', async () => {
    tokenIssuer.setNextVerifyError(new TokenExpiredError())
    const err = await useCase.execute('any-token').catch(e => e)

    expect(err instanceof InvalidTokenError).toBe(true)
  })
})
