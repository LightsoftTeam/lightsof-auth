import { describe, it, expect } from 'vitest'
import { User } from './user.js'
import { Email } from './email.js'

const makeEmail = (v = 'user@example.com') => Email.create(v)
const NOW = new Date('2024-01-01T00:00:00Z')
const LATER = new Date('2024-06-01T00:00:00Z')

function makeUser(overrides?: Partial<Parameters<typeof User.create>[0]>): User {
  return User.create({
    id: 'id-1',
    email: makeEmail(),
    passwordHash: 'hashed',
    roles: ['user'],
    profile: {},
    createdAt: NOW,
    updatedAt: NOW,
    ...overrides,
  })
}

describe('User entity', () => {
  describe('User.create', () => {
    it('creates a user with the given properties', () => {
      const user = makeUser()
      expect(user.id).toBe('id-1')
      expect(user.email.value).toBe('user@example.com')
      expect(user.passwordHash).toBe('hashed')
      expect(user.roles).toEqual(['user'])
    })

    it('freezes the roles array (immutable reference)', () => {
      const user = makeUser()
      expect(Object.isFrozen(user.roles)).toBe(true)
    })
  })

  describe('account-state defaults', () => {
    it('defaults to active, unverified, and null timestamps', () => {
      const user = makeUser()
      expect(user.status).toBe('active')
      expect(user.emailVerified).toBe(false)
      expect(user.emailVerifiedAt).toBeNull()
      expect(user.lastLoginAt).toBeNull()
    })

    it('allows overriding account-state defaults', () => {
      const verifiedAt = new Date('2024-02-02T00:00:00Z')
      const user = makeUser({ status: 'disabled', emailVerified: true, emailVerifiedAt: verifiedAt })
      expect(user.status).toBe('disabled')
      expect(user.emailVerified).toBe(true)
      expect(user.emailVerifiedAt).toBe(verifiedAt)
    })
  })

  describe('generic profile', () => {
    it('carries a typed profile through create and toPublic', () => {
      interface Profile { firstName: string; lastName: string }
      const user = User.create<Profile>({
        id: 'p-1',
        email: makeEmail(),
        passwordHash: 'h',
        roles: ['user'],
        profile: { firstName: 'Ada', lastName: 'Lovelace' },
        createdAt: NOW,
        updatedAt: NOW,
      })
      const profile: Profile = user.profile
      expect(profile.firstName).toBe('Ada')
      expect(user.toPublic().profile.lastName).toBe('Lovelace')
    })
  })

  describe('User.rehydrate', () => {
    it('rehydrates a user from a persistence row', () => {
      const email = makeEmail()
      const user = User.rehydrate(
        { id: 'r-1', email: 'user@example.com', passwordHash: 'h', roles: ['admin'], createdAt: '2024-01-01', updatedAt: '2024-01-01' },
        email,
      )
      expect(user.id).toBe('r-1')
      expect(user.email).toBe(email)
      expect(user.createdAt).toBeInstanceOf(Date)
    })

    it('defaults missing legacy fields (status active, unverified, null dates, empty profile)', () => {
      const user = User.rehydrate(
        { id: 'r-1', email: 'user@example.com', passwordHash: 'h', roles: ['user'], createdAt: '2024-01-01', updatedAt: '2024-01-01' },
        makeEmail(),
      )
      expect(user.status).toBe('active')
      expect(user.emailVerified).toBe(false)
      expect(user.emailVerifiedAt).toBeNull()
      expect(user.lastLoginAt).toBeNull()
      expect(user.profile).toEqual({})
    })

    it('parses nullable date fields when present', () => {
      const user = User.rehydrate(
        {
          id: 'r-1', email: 'user@example.com', passwordHash: 'h', roles: ['user'],
          status: 'disabled', emailVerified: true,
          emailVerifiedAt: '2024-03-01T00:00:00Z', lastLoginAt: '2024-04-01T00:00:00Z',
          createdAt: '2024-01-01', updatedAt: '2024-01-01',
        },
        makeEmail(),
      )
      expect(user.status).toBe('disabled')
      expect(user.emailVerified).toBe(true)
      expect(user.emailVerifiedAt).toBeInstanceOf(Date)
      expect(user.lastLoginAt).toBeInstanceOf(Date)
    })
  })

  describe('immutable transforms', () => {
    it('withRole returns a NEW instance and adds the role', () => {
      const user = makeUser()
      const updated = user.withRole('admin', LATER)
      expect(updated).not.toBe(user)
      expect(updated.roles).toContain('admin')
      expect(updated.roles).toContain('user')
      expect(user.roles).toEqual(['user']) // original unchanged
    })

    it('withRole does not duplicate an already-present role', () => {
      const user = makeUser({ roles: ['user', 'admin'] })
      const updated = user.withRole('admin', LATER)
      expect(updated.roles.filter(r => r === 'admin')).toHaveLength(1)
    })

    it('withRoles replaces all existing roles', () => {
      const user = makeUser({ roles: ['user'] })
      const updated = user.withRoles(['admin', 'editor'], LATER)
      expect(updated.roles).toEqual(['admin', 'editor'])
      expect(user.roles).toEqual(['user']) // original unchanged
    })

    it('withPasswordHash returns a NEW instance with updated hash', () => {
      const user = makeUser()
      const updated = user.withPasswordHash('new-hash', LATER)
      expect(updated).not.toBe(user)
      expect(updated.passwordHash).toBe('new-hash')
      expect(user.passwordHash).toBe('hashed') // original unchanged
    })

    it('withUpdatedAt returns a NEW instance with updated timestamp', () => {
      const user = makeUser()
      const updated = user.withUpdatedAt(LATER)
      expect(updated).not.toBe(user)
      expect(updated.updatedAt).toBe(LATER)
      expect(user.updatedAt).toBe(NOW) // original unchanged
    })

    it('all transforms update the updatedAt timestamp', () => {
      const user = makeUser()
      expect(user.withRole('admin', LATER).updatedAt).toBe(LATER)
      expect(user.withRoles(['admin'], LATER).updatedAt).toBe(LATER)
      expect(user.withPasswordHash('h2', LATER).updatedAt).toBe(LATER)
      expect(user.withProfile({}, LATER).updatedAt).toBe(LATER)
      expect(user.withStatus('disabled', LATER).updatedAt).toBe(LATER)
      expect(user.withEmailVerified(true, LATER).updatedAt).toBe(LATER)
    })

    it('withProfile replaces the profile and returns a new instance', () => {
      const user = makeUser({ profile: { a: 1 } })
      const updated = user.withProfile({ b: 2 }, LATER)
      expect(updated).not.toBe(user)
      expect(updated.profile).toEqual({ b: 2 })
      expect(user.profile).toEqual({ a: 1 })
    })

    it('withStatus changes the account status', () => {
      const user = makeUser()
      const disabled = user.withStatus('disabled', LATER)
      expect(disabled.status).toBe('disabled')
      expect(user.status).toBe('active')
    })

    it('withEmailVerified(true) sets emailVerifiedAt to now', () => {
      const user = makeUser()
      const verified = user.withEmailVerified(true, LATER)
      expect(verified.emailVerified).toBe(true)
      expect(verified.emailVerifiedAt).toBe(LATER)
    })

    it('withEmailVerified(false) clears emailVerifiedAt', () => {
      const user = makeUser({ emailVerified: true, emailVerifiedAt: NOW })
      const unverified = user.withEmailVerified(false, LATER)
      expect(unverified.emailVerified).toBe(false)
      expect(unverified.emailVerifiedAt).toBeNull()
    })

    it('withEmail replaces the email and resets verification state', () => {
      const user = makeUser({ email: makeEmail('old@example.com'), emailVerified: true, emailVerifiedAt: NOW })
      const newEmail = makeEmail('new@example.com')
      const updated = user.withEmail(newEmail, LATER)
      expect(updated.email.value).toBe('new@example.com')
      expect(updated.emailVerified).toBe(false)
      expect(updated.emailVerifiedAt).toBeNull()
      expect(updated.updatedAt).toBe(LATER)
      expect(user.email.value).toBe('old@example.com') // original unchanged
    })

    it('recordLogin sets lastLoginAt without bumping updatedAt', () => {
      const user = makeUser()
      const loginTime = new Date('2024-07-01T00:00:00Z')
      const loggedIn = user.recordLogin(loginTime)
      expect(loggedIn).not.toBe(user)
      expect(loggedIn.lastLoginAt).toBe(loginTime)
      expect(loggedIn.updatedAt).toBe(NOW) // unchanged
    })
  })

  describe('toPublic', () => {
    it('omits passwordHash from the result', () => {
      const user = makeUser()
      const pub = user.toPublic()
      expect(pub).not.toHaveProperty('passwordHash')
    })

    it('returns email as a string (not Email instance)', () => {
      const user = makeUser()
      const pub = user.toPublic()
      expect(typeof pub.email).toBe('string')
      expect(pub.email).toBe('user@example.com')
    })

    it('preserves id, roles, createdAt, updatedAt', () => {
      const user = makeUser()
      const pub = user.toPublic()
      expect(pub.id).toBe('id-1')
      expect(pub.roles).toEqual(['user'])
      expect(pub.createdAt).toBe(NOW)
      expect(pub.updatedAt).toBe(NOW)
    })

    it('includes profile and account-state fields', () => {
      const verifiedAt = new Date('2024-05-01T00:00:00Z')
      const lastLogin = new Date('2024-06-15T00:00:00Z')
      const user = makeUser({
        profile: { nickname: 'ada' },
        status: 'disabled',
        emailVerified: true,
        emailVerifiedAt: verifiedAt,
        lastLoginAt: lastLogin,
      })
      const pub = user.toPublic()
      expect(pub.profile).toEqual({ nickname: 'ada' })
      expect(pub.status).toBe('disabled')
      expect(pub.emailVerified).toBe(true)
      expect(pub.emailVerifiedAt).toBe(verifiedAt)
      expect(pub.lastLoginAt).toBe(lastLogin)
      expect(pub).not.toHaveProperty('passwordHash')
    })

    it('exposes deletedAt (null by default)', () => {
      expect(makeUser().toPublic().deletedAt).toBeNull()
    })
  })

  describe('soft delete', () => {
    it('isDeleted is false for a fresh user', () => {
      expect(makeUser().isDeleted).toBe(false)
      expect(makeUser().deletedAt).toBeNull()
    })

    it('markDeleted stamps deletedAt and bumps updatedAt', () => {
      const deleted = makeUser().markDeleted(LATER)
      expect(deleted.deletedAt).toBe(LATER)
      expect(deleted.updatedAt).toBe(LATER)
      expect(deleted.isDeleted).toBe(true)
      expect(deleted.toPublic().deletedAt).toBe(LATER)
    })

    it('markDeleted returns a new instance (immutability)', () => {
      const user = makeUser()
      const deleted = user.markDeleted(LATER)
      expect(deleted).not.toBe(user)
      expect(user.isDeleted).toBe(false)
    })

    it('rehydrate restores deletedAt from a row (string date)', () => {
      const user = User.rehydrate(
        {
          id: 'id-1',
          email: 'user@example.com',
          passwordHash: 'hashed',
          roles: ['user'],
          deletedAt: '2024-06-01T00:00:00Z',
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-06-01T00:00:00Z',
        },
        makeEmail(),
      )
      expect(user.deletedAt).toEqual(LATER)
      expect(user.isDeleted).toBe(true)
    })
  })
})
