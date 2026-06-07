import { describe, it, expect } from 'vitest'
import { createAuth } from './create-auth.js'
import { CapabilityUnavailableError } from '../domain/errors.js'
import {
  FakeUserRepository,
  FakeEmailSender,
  FakeResetTokenRepository,
  FakePasswordHasher,
  FakeTokenIssuer,
  FakeClock,
  FakeIdGenerator,
} from '../application/use-cases/__fakes__/fakes.js'
import type { CreateAuthOptions } from '../application/ports/inbound/auth-facade.js'

// ---------------------------------------------------------------------------
// Shared config & factories
// ---------------------------------------------------------------------------

const BASE_CONFIG: CreateAuthOptions['config'] = {
  jwtSecret: 'test-secret-must-be-at-least-32-chars!!',
  bcryptRounds: 4,
  defaultRoles: ['user'],
  rolePermissions: { admin: ['*'], user: ['read'] },
}

function makeFakePorts() {
  return {
    userRepository: new FakeUserRepository(),
    passwordHasher: new FakePasswordHasher(),
    tokenIssuer: new FakeTokenIssuer(),
    clock: new FakeClock(),
    idGenerator: new FakeIdGenerator(),
    resetTokenHasher: new FakePasswordHasher(),
  }
}

// ---------------------------------------------------------------------------
// createAuth without reset ports → AuthCore
// ---------------------------------------------------------------------------

describe('createAuth — core only (no reset ports)', () => {
  it('returns a facade with register, login, verifyToken, checkPermission', () => {
    const { userRepository, passwordHasher, tokenIssuer, clock, idGenerator } = makeFakePorts()
    const auth = createAuth({
      config: BASE_CONFIG,
      userRepository,
      passwordHasher,
      tokenIssuer,
      clock,
      idGenerator,
    })

    expect(typeof auth.register).toBe('function')
    expect(typeof auth.login).toBe('function')
    expect(typeof auth.verifyToken).toBe('function')
    expect(typeof auth.checkPermission).toBe('function')
  })

  it('register creates a user and login returns a token', async () => {
    const { userRepository, passwordHasher, tokenIssuer, clock, idGenerator } = makeFakePorts()
    const auth = createAuth({
      config: BASE_CONFIG,
      userRepository,
      passwordHasher,
      tokenIssuer,
      clock,
      idGenerator,
    })

    await auth.register({ email: 'alice@example.com', password: 'secret123', profile: {} })
    const { token } = await auth.login({ email: 'alice@example.com', password: 'secret123' })
    expect(typeof token).toBe('string')
  })

  it('throws CapabilityUnavailableError when requestPasswordReset called without ports', async () => {
    const { userRepository, passwordHasher, tokenIssuer, clock, idGenerator } = makeFakePorts()
    const auth = createAuth({
      config: BASE_CONFIG,
      userRepository,
      passwordHasher,
      tokenIssuer,
      clock,
      idGenerator,
    }) as unknown as { requestPasswordReset: (i: { email: string }) => Promise<void> }

    await expect(auth.requestPasswordReset({ email: 'alice@example.com' })).rejects.toBeInstanceOf(
      CapabilityUnavailableError,
    )
  })

  it('throws CapabilityUnavailableError when resetPassword called without ports', async () => {
    const { userRepository, passwordHasher, tokenIssuer, clock, idGenerator } = makeFakePorts()
    const auth = createAuth({
      config: BASE_CONFIG,
      userRepository,
      passwordHasher,
      tokenIssuer,
      clock,
      idGenerator,
    }) as unknown as { resetPassword: (i: { rawToken: string; newPassword: string }) => Promise<void> }

    await expect(auth.resetPassword({ rawToken: 'tok', newPassword: 'new' })).rejects.toBeInstanceOf(
      CapabilityUnavailableError,
    )
  })
})

// ---------------------------------------------------------------------------
// createAuth with both reset ports → AuthWithReset
// ---------------------------------------------------------------------------

describe('createAuth — with reset ports (AuthWithReset)', () => {
  it('returns a facade with requestPasswordReset and resetPassword', () => {
    const { userRepository, passwordHasher, tokenIssuer, clock, idGenerator, resetTokenHasher } =
      makeFakePorts()
    const emailSender = new FakeEmailSender()
    const resetTokenRepository = new FakeResetTokenRepository()

    const auth = createAuth({
      config: BASE_CONFIG,
      userRepository,
      passwordHasher,
      tokenIssuer,
      clock,
      idGenerator,
      resetTokenHasher,
      emailSender,
      resetTokenRepository,
    })

    expect(typeof auth.requestPasswordReset).toBe('function')
    expect(typeof auth.resetPassword).toBe('function')
  })

  it('requestPasswordReset sends an email for an existing user', async () => {
    const { userRepository, passwordHasher, tokenIssuer, clock, idGenerator, resetTokenHasher } =
      makeFakePorts()
    const emailSender = new FakeEmailSender()
    const resetTokenRepository = new FakeResetTokenRepository()

    const auth = createAuth({
      config: BASE_CONFIG,
      userRepository,
      passwordHasher,
      tokenIssuer,
      clock,
      idGenerator,
      resetTokenHasher,
      emailSender,
      resetTokenRepository,
    })

    await auth.register({ email: 'bob@example.com', password: 'pass', profile: {} })
    await auth.requestPasswordReset({ email: 'bob@example.com' })

    expect(emailSender.sent.length).toBe(1)
    expect(emailSender.sent[0].to).toBe('bob@example.com')
  })

  it('full reset flow: request → reset → login with new password', async () => {
    const { userRepository, passwordHasher, tokenIssuer, clock, idGenerator, resetTokenHasher } =
      makeFakePorts()
    const emailSender = new FakeEmailSender()
    const resetTokenRepository = new FakeResetTokenRepository()

    const auth = createAuth({
      config: BASE_CONFIG,
      userRepository,
      passwordHasher,
      tokenIssuer,
      clock,
      idGenerator,
      resetTokenHasher,
      emailSender,
      resetTokenRepository,
    })

    await auth.register({ email: 'carol@example.com', password: 'old-pass', profile: {} })
    await auth.requestPasswordReset({ email: 'carol@example.com' })

    const rawToken = emailSender.sent[0].rawToken
    await auth.resetPassword({ rawToken, newPassword: 'new-pass' })

    const { token } = await auth.login({ email: 'carol@example.com', password: 'new-pass' })
    expect(typeof token).toBe('string')
  })
})

// ---------------------------------------------------------------------------
// Adapter wiring checks
// ---------------------------------------------------------------------------

describe('createAuth — adapter defaults', () => {
  it('works without adapter overrides (uses real bcryptjs/jose/clock/id)', async () => {
    const userRepository = new FakeUserRepository()
    const auth = createAuth({ config: BASE_CONFIG, userRepository })

    const result = await auth.register({ email: 'default@example.com', password: 'SecurePass1!', profile: {} })
    expect(result.id).toBeDefined()
    expect(result.email).toBe('default@example.com')
  })

  it('checkPermission uses configured rolePermissions', () => {
    const { userRepository } = makeFakePorts()
    const auth = createAuth({ config: BASE_CONFIG, userRepository })

    expect(auth.checkPermission({ roles: ['admin'], permission: 'anything' })).toBe(true)
    expect(auth.checkPermission({ roles: ['user'], permission: 'read' })).toBe(true)
    expect(auth.checkPermission({ roles: ['user'], permission: 'write' })).toBe(false)
  })

  it('listUsers returns empty list initially', async () => {
    const { userRepository } = makeFakePorts()
    const auth = createAuth({ config: BASE_CONFIG, userRepository })

    const result = await auth.listUsers()
    expect(result.users).toHaveLength(0)
    expect(result.nextCursor).toBeUndefined()
  })
})

// ---------------------------------------------------------------------------
// CapabilityUnavailableError guard
// ---------------------------------------------------------------------------

describe('CapabilityUnavailableError', () => {
  it('has correct code and name', () => {
    const err = new CapabilityUnavailableError('requestPasswordReset')
    expect(err.code).toBe('CAPABILITY_UNAVAILABLE')
    expect(err.name).toBe('CapabilityUnavailableError')
    expect(err.message).toContain('requestPasswordReset')
  })
})
