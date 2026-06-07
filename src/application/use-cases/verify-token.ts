import { AuthError, InvalidTokenError } from '../../domain/errors.js'
import type { TokenIssuerPort } from '../ports/outbound/token-issuer.port.js'
import type { VerifyTokenOutput } from '../ports/inbound/auth-facade.js'

export interface VerifyTokenPorts {
  tokenIssuer: TokenIssuerPort
}

export class VerifyToken {
  private readonly tokenIssuer: TokenIssuerPort

  constructor(ports: VerifyTokenPorts) {
    this.tokenIssuer = ports.tokenIssuer
  }

  async execute(token: string): Promise<VerifyTokenOutput> {
    try {
      const principal = await this.tokenIssuer.verify(token)
      return { principal }
    } catch (err) {
      if (err instanceof AuthError) throw err
      throw new InvalidTokenError()
    }
  }
}
