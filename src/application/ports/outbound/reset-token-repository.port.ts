export interface ResetTokenRecord {
  /** Unique identifier for this token record. */
  id: string
  /** Hashed token value — never store raw tokens. */
  tokenHash: string
  /** The user this reset token belongs to. */
  userId: string
  /** When the token expires. */
  expiresAt: Date
  /** Whether the token has been used or explicitly invalidated. */
  used: boolean
}

/**
 * Optional capability: persist short-lived password-reset tokens.
 * If not wired at the composition root, requestPasswordReset / resetPassword are unavailable.
 */
export interface ResetTokenRepositoryPort {
  save(record: ResetTokenRecord): Promise<void>
  findByHash(tokenHash: string): Promise<ResetTokenRecord | undefined>
  invalidate(id: string): Promise<void>
}
