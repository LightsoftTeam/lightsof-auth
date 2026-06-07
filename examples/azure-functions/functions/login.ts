/**
 * POST /api/login
 *
 * Accepts { email, password } and returns a signed JWT token plus user info.
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions'
import {
  InvalidCredentialsError,
  UserNotFoundError,
  AccountDisabledError,
  EmailNotVerifiedError,
} from '@lightsoft-pe/auth'
import { auth } from '../composition.js'

async function loginHandler(
  req: HttpRequest,
  _ctx: InvocationContext,
): Promise<HttpResponseInit> {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return { status: 400, jsonBody: { error: 'Invalid JSON body' } }
  }

  const { email, password } = body as Record<string, unknown>

  if (typeof email !== 'string' || typeof password !== 'string') {
    return { status: 400, jsonBody: { error: 'email and password are required strings' } }
  }

  try {
    const result = await auth.login({ email, password })
    return { status: 200, jsonBody: result }
  } catch (err) {
    if (err instanceof InvalidCredentialsError || err instanceof UserNotFoundError) {
      // Unified 401 — do not reveal whether email exists
      return { status: 401, jsonBody: { error: 'Invalid credentials' } }
    }
    if (err instanceof AccountDisabledError) {
      // Only reachable after a correct password, so revealing this is safe.
      return { status: 403, jsonBody: { error: 'Account is disabled' } }
    }
    if (err instanceof EmailNotVerifiedError) {
      return { status: 403, jsonBody: { error: 'Email address has not been verified' } }
    }
    throw err
  }
}

app.http('login', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'login',
  handler: loginHandler,
})
