export class AuthError extends Error {
  readonly code: string

  constructor(message: string, code: string) {
    super(message)
    this.name = 'AuthError'
    this.code = code
    Object.setPrototypeOf(this, new.target.prototype)
  }
}

export class UserAlreadyExistsError extends AuthError {
  constructor(email: string) {
    super(`User already exists: ${email}`, 'USER_ALREADY_EXISTS')
    this.name = 'UserAlreadyExistsError'
  }
}

export class UserNotFoundError extends AuthError {
  constructor(identifier: string) {
    super(`User not found: ${identifier}`, 'USER_NOT_FOUND')
    this.name = 'UserNotFoundError'
  }
}

export class InvalidCredentialsError extends AuthError {
  constructor() {
    super('Invalid credentials', 'INVALID_CREDENTIALS')
    this.name = 'InvalidCredentialsError'
  }
}

export class InvalidTokenError extends AuthError {
  constructor(reason?: string, code = 'INVALID_TOKEN') {
    super(reason ?? 'Invalid token', code)
    this.name = 'InvalidTokenError'
  }
}

export class TokenExpiredError extends InvalidTokenError {
  constructor() {
    super('Token has expired', 'TOKEN_EXPIRED')
    this.name = 'TokenExpiredError'
    Object.setPrototypeOf(this, new.target.prototype)
  }
}

export class AccountDisabledError extends AuthError {
  constructor() {
    super('Account is disabled', 'ACCOUNT_DISABLED')
    this.name = 'AccountDisabledError'
  }
}

export class EmailNotVerifiedError extends AuthError {
  constructor() {
    super('Email address has not been verified', 'EMAIL_NOT_VERIFIED')
    this.name = 'EmailNotVerifiedError'
  }
}

export class InvalidEmailError extends AuthError {
  constructor(value: string) {
    super(`Invalid email address: ${value}`, 'INVALID_EMAIL')
    this.name = 'InvalidEmailError'
  }
}

export class CapabilityUnavailableError extends AuthError {
  constructor(capability: string) {
    super(`Capability not available: ${capability}`, 'CAPABILITY_UNAVAILABLE')
    this.name = 'CapabilityUnavailableError'
  }
}

export class InvalidResetTokenError extends AuthError {
  constructor() {
    super('Reset token is invalid or has expired', 'INVALID_RESET_TOKEN')
    this.name = 'InvalidResetTokenError'
  }
}
