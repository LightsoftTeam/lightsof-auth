import { type Principal } from '../inbound/auth-facade.js'

export interface TokenIssueOptions {
  /** Token lifetime in seconds. Defaults to adapter configuration. */
  expiresInSeconds?: number
  /** Additional claims to embed in the token. */
  claims?: Record<string, unknown>
}

export interface TokenIssuerPort {
  issue(principal: Principal, options?: TokenIssueOptions): Promise<string>
  verify(token: string): Promise<Principal>
}
