/**
 * POST /api/register
 *
 * Accepts { email, password } and creates a new user account.
 * Returns the new user's id, email, and roles.
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions'
import { UserAlreadyExistsError, InvalidEmailError } from '@lightsoft-pe/auth'
import { auth } from '../composition.js'

async function registerHandler(
  req: HttpRequest,
  _ctx: InvocationContext,
): Promise<HttpResponseInit> {
  let body: unknown
  try {
    body = await req.json()
  } catch {
    return { status: 400, jsonBody: { error: 'Invalid JSON body' } }
  }

  const { email, password, firstName, lastName } = body as Record<string, unknown>

  if (typeof email !== 'string' || typeof password !== 'string') {
    return { status: 400, jsonBody: { error: 'email and password are required strings' } }
  }

  if (typeof firstName !== 'string' || typeof lastName !== 'string') {
    return { status: 400, jsonBody: { error: 'firstName and lastName are required strings' } }
  }

  try {
    const result = await auth.register({
      email,
      password,
      profile: { firstName, lastName },
    })
    return { status: 201, jsonBody: result }
  } catch (err) {
    if (err instanceof UserAlreadyExistsError) {
      return { status: 409, jsonBody: { error: 'Email already registered' } }
    }
    if (err instanceof InvalidEmailError) {
      return { status: 422, jsonBody: { error: 'Invalid email format' } }
    }
    throw err // let Azure Functions log the unexpected error
  }
}

app.http('register', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'register',
  handler: registerHandler,
})
