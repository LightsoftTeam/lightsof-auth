/**
 * GET /api/verify
 *
 * Validates the Bearer token in the Authorization header.
 * Returns the decoded principal (userId, email, roles) for downstream use.
 *
 * This demonstrates the requireAuth middleware pattern:
 * any protected endpoint can call requireAuth(req) at the top of its handler.
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions'
import { requireAuth } from '../middleware/requireAuth.js'

async function verifyHandler(
  req: HttpRequest,
  _ctx: InvocationContext,
): Promise<HttpResponseInit> {
  const principal = await requireAuth(req)

  if (!principal) {
    return { status: 401, jsonBody: { error: 'Unauthorized — missing or invalid token' } }
  }

  return { status: 200, jsonBody: { principal } }
}

app.http('verify', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'verify',
  handler: verifyHandler,
})
