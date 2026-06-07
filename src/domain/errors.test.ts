import { describe, it, expect } from 'vitest'
import {
  AuthError,
  UserAlreadyExistsError,
  UserNotFoundError,
  InvalidCredentialsError,
  InvalidTokenError,
  TokenExpiredError,
  AccountDisabledError,
  EmailNotVerifiedError,
  InvalidEmailError,
  CapabilityUnavailableError,
  InvalidResetTokenError,
} from './errors.js'

describe('AuthError hierarchy', () => {
  it('AuthError is an instance of Error', () => {
    const err = new AuthError('msg', 'CODE')
    expect(err).toBeInstanceOf(Error)
    expect(err.code).toBe('CODE')
    expect(err.message).toBe('msg')
  })

  const cases: Array<[string, AuthError, string]> = [
    ['UserAlreadyExistsError', new UserAlreadyExistsError('a@b.com'), 'USER_ALREADY_EXISTS'],
    ['UserNotFoundError', new UserNotFoundError('id-1'), 'USER_NOT_FOUND'],
    ['InvalidCredentialsError', new InvalidCredentialsError(), 'INVALID_CREDENTIALS'],
    ['InvalidTokenError', new InvalidTokenError(), 'INVALID_TOKEN'],
    ['TokenExpiredError', new TokenExpiredError(), 'TOKEN_EXPIRED'],
    ['AccountDisabledError', new AccountDisabledError(), 'ACCOUNT_DISABLED'],
    ['EmailNotVerifiedError', new EmailNotVerifiedError(), 'EMAIL_NOT_VERIFIED'],
    ['InvalidEmailError', new InvalidEmailError('bad'), 'INVALID_EMAIL'],
    ['CapabilityUnavailableError', new CapabilityUnavailableError('emailReset'), 'CAPABILITY_UNAVAILABLE'],
    ['InvalidResetTokenError', new InvalidResetTokenError(), 'INVALID_RESET_TOKEN'],
  ]

  for (const [name, err, expectedCode] of cases) {
    it(`${name} is instanceof AuthError and has stable code '${expectedCode}'`, () => {
      expect(err).toBeInstanceOf(AuthError)
      expect(err).toBeInstanceOf(Error)
      expect(err.code).toBe(expectedCode)
    })
  }

  it('instanceof check works across prototype chain (setPrototypeOf fix)', () => {
    const err = new UserNotFoundError('u1')
    expect(err instanceof UserNotFoundError).toBe(true)
    expect(err instanceof AuthError).toBe(true)
    expect(err instanceof Error).toBe(true)
  })

  it('TokenExpiredError is a subclass of InvalidTokenError', () => {
    const err = new TokenExpiredError()
    expect(err).toBeInstanceOf(InvalidTokenError)
    expect(err).toBeInstanceOf(AuthError)
    expect(err.code).toBe('TOKEN_EXPIRED')
    expect(err.name).toBe('TokenExpiredError')
  })
})
