import { InvalidEmailError } from './errors.js'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export class Email {
  private readonly _value: string

  private constructor(value: string) {
    this._value = value
  }

  static create(raw: string): Email {
    const trimmed = raw.trim().toLowerCase()
    if (!EMAIL_REGEX.test(trimmed)) {
      throw new InvalidEmailError(raw)
    }
    return new Email(trimmed)
  }

  get value(): string {
    return this._value
  }

  equals(other: Email): boolean {
    return this._value === other._value
  }

  toString(): string {
    return this._value
  }
}
