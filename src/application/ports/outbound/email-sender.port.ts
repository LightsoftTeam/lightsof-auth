/**
 * Optional capability: send transactional emails.
 * If not wired at the composition root, password-reset flows are unavailable.
 */
export interface EmailSenderPort {
  sendPasswordReset(to: string, rawToken: string): Promise<void>
}
