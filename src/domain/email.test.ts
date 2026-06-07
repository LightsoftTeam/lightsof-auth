import { describe, it, expect } from 'vitest'
import { Email } from './email.js'
import { InvalidEmailError } from './errors.js'

describe('Email value object', () => {
  describe('Email.create', () => {
    it('accepts a valid email and normalises to lowercase', () => {
      const email = Email.create('User@Example.COM')
      expect(email.value).toBe('user@example.com')
    })

    it('trims surrounding whitespace before validating', () => {
      const email = Email.create('  hello@world.io  ')
      expect(email.value).toBe('hello@world.io')
    })

    it('accepts a valid email with subdomain', () => {
      const email = Email.create('a@b.c.org')
      expect(email.value).toBe('a@b.c.org')
    })

    it('throws InvalidEmailError for a string with no @', () => {
      expect(() => Email.create('notanemail')).toThrow(InvalidEmailError)
    })

    it('throws InvalidEmailError for a string with no domain', () => {
      expect(() => Email.create('user@')).toThrow(InvalidEmailError)
    })

    it('throws InvalidEmailError for an empty string', () => {
      expect(() => Email.create('')).toThrow(InvalidEmailError)
    })

    it('throws InvalidEmailError for a string with spaces inside', () => {
      expect(() => Email.create('user @example.com')).toThrow(InvalidEmailError)
    })

    it('carries a stable error code on InvalidEmailError', () => {
      try {
        Email.create('bad')
      } catch (err) {
        expect(err).toBeInstanceOf(InvalidEmailError)
        expect((err as InvalidEmailError).code).toBe('INVALID_EMAIL')
      }
    })
  })

  describe('Email.equals', () => {
    it('returns true for two emails with the same normalised value', () => {
      const a = Email.create('test@example.com')
      const b = Email.create('TEST@EXAMPLE.COM')
      expect(a.equals(b)).toBe(true)
    })

    it('returns false for different emails', () => {
      const a = Email.create('a@x.com')
      const b = Email.create('b@x.com')
      expect(a.equals(b)).toBe(false)
    })
  })

  describe('Email.toString', () => {
    it('returns the normalised value', () => {
      const email = Email.create('User@Domain.Net')
      expect(email.toString()).toBe('user@domain.net')
    })
  })
})
