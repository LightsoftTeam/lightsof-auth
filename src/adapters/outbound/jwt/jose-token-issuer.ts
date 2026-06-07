import { SignJWT, jwtVerify, errors as joseErrors } from 'jose'
import { InvalidTokenError, TokenExpiredError } from '../../../domain/errors.js'
import type { TokenIssuerPort, TokenIssueOptions } from '../../../application/ports/outbound/token-issuer.port.js'
import type { Principal } from '../../../application/ports/inbound/auth-facade.js'

const DEFAULT_ACCESS_TOKEN_TTL_SECONDS = 3600

export class JoseTokenIssuer implements TokenIssuerPort {
  private readonly secretKey: Uint8Array
  private readonly accessTokenTtlSeconds: number

  constructor(jwtSecret: string, accessTokenTtlSeconds = DEFAULT_ACCESS_TOKEN_TTL_SECONDS) {
    this.secretKey = new TextEncoder().encode(jwtSecret)
    this.accessTokenTtlSeconds = accessTokenTtlSeconds
  }

  async issue(principal: Principal, options?: TokenIssueOptions): Promise<string> {
    const ttl = options?.expiresInSeconds ?? this.accessTokenTtlSeconds
    const now = Math.floor(Date.now() / 1000)

    const jwt = new SignJWT({
      sub: principal.userId,
      email: principal.email,
      roles: principal.roles,
      ...(options?.claims ?? {}),
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt(now)
      .setExpirationTime(now + ttl)

    return jwt.sign(this.secretKey)
  }

  async verify(token: string): Promise<Principal> {
    try {
      const { payload } = await jwtVerify(token, this.secretKey, {
        algorithms: ['HS256'],
      })

      if (typeof payload.sub !== 'string' || typeof payload['email'] !== 'string') {
        throw new InvalidTokenError('Missing required claims')
      }

      const roles = Array.isArray(payload['roles']) ? (payload['roles'] as string[]) : []

      return {
        userId: payload.sub,
        email: payload['email'] as string,
        roles,
      }
    } catch (err) {
      if (err instanceof InvalidTokenError) throw err
      if (err instanceof joseErrors.JWTExpired) throw new TokenExpiredError()
      throw new InvalidTokenError()
    }
  }
}
