/**
 * Token verification middleware helper.
 *
 * Usage:
 *   const principal = await requireAuth(req)
 *   if (!principal) return { status: 401, jsonBody: { error: 'Unauthorized' } }
 *
 * Returns the Principal (userId, email, roles) on success, or null on failure.
 * The caller is responsible for returning an appropriate HTTP response when null.
 */

import { HttpRequest } from '@azure/functions'
import { Principal, InvalidTokenError, TokenExpiredError } from '@lightsoft-pe/auth'
import { auth } from '../composition.js'

export async function requireAuth(req: HttpRequest): Promise<Principal | null> {
  const authHeader = req.headers.get('authorization') ?? ''
  const [scheme, token] = authHeader.split(' ')

  if (scheme?.toLowerCase() !== 'bearer' || !token) {
    return null
  }

  try {
    const { principal } = await auth.verifyToken(token)
    return principal
  } catch (err) {
    if (err instanceof InvalidTokenError || err instanceof TokenExpiredError) {
      return null
    }
    throw err
  }
}
