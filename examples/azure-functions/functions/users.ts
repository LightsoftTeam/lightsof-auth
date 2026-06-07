/**
 * GET /api/users — admin-only endpoint.
 *
 * Lists all users. Requires a Bearer token with the 'admin' role and
 * the 'users:read' permission (as configured in rolePermissions in composition.ts).
 *
 * This demonstrates:
 * 1. requireAuth — token verification middleware
 * 2. auth.checkPermission — RBAC guard using rolePermissions from the config
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions'
import { auth } from '../composition.js'
import { requireAuth } from '../middleware/requireAuth.js'

async function usersHandler(
  req: HttpRequest,
  _ctx: InvocationContext,
): Promise<HttpResponseInit> {
  // Step 1 — authenticate
  const principal = await requireAuth(req)
  if (!principal) {
    return { status: 401, jsonBody: { error: 'Unauthorized' } }
  }

  // Step 2 — authorize (RBAC)
  const allowed = auth.checkPermission({ roles: principal.roles, permission: 'users:read' })
  if (!allowed) {
    return { status: 403, jsonBody: { error: 'Forbidden — requires users:read permission' } }
  }

  // Step 3 — serve
  const cursor = req.query.get('cursor') ?? undefined
  const limitRaw = req.query.get('limit')
  const limit = limitRaw ? parseInt(limitRaw, 10) : 50

  const result = await auth.listUsers({ cursor, limit })
  return { status: 200, jsonBody: result }
}

app.http('users', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'users',
  handler: usersHandler,
})
