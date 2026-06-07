/**
 * Composition root — wires the auth package into Azure Functions.
 *
 * This file lives in your CONSUMER project (the Azure Functions app).
 * It is the INBOUND adapter: it calls createAuth() with the Cosmos-backed
 * repositories and holds the singleton facade for use by HTTP trigger handlers.
 *
 * Architecture note: the auth package has no knowledge of Azure Functions.
 * Dependency flows inward — this file depends on the package, not the other way.
 */

import { createAuth } from '@lightsoft-pe/auth'
import {
  createCosmosUserRepository,
  createCosmosResetTokenRepository,
} from '@lightsoft-pe/auth/adapters/cosmos'
import { CosmosClient } from '@azure/cosmos'

// ---------------------------------------------------------------------------
// Profile type — the application-specific shape stored on each user.
// The auth package is generic over this type; pass it to createAuth<Profile>().
// ---------------------------------------------------------------------------

export interface Profile {
  firstName: string
  lastName: string
}

// ---------------------------------------------------------------------------
// Environment
// ---------------------------------------------------------------------------

const JWT_SECRET = process.env.JWT_SECRET
if (!JWT_SECRET) throw new Error('JWT_SECRET env var is required')

const COSMOS_ENDPOINT = process.env.COSMOS_ENDPOINT
const COSMOS_KEY = process.env.COSMOS_KEY
const COSMOS_DB = process.env.COSMOS_DATABASE ?? 'authdb'

if (!COSMOS_ENDPOINT || !COSMOS_KEY) {
  throw new Error('COSMOS_ENDPOINT and COSMOS_KEY env vars are required')
}

// ---------------------------------------------------------------------------
// Infrastructure — Cosmos DB containers
// ---------------------------------------------------------------------------

const cosmos = new CosmosClient({ endpoint: COSMOS_ENDPOINT, key: COSMOS_KEY })
const db = cosmos.database(COSMOS_DB)

const usersContainer = db.container('users')
const resetTokensContainer = db.container('resetTokens')

// ---------------------------------------------------------------------------
// Repositories (outbound adapters from auth/adapters/cosmos)
// ---------------------------------------------------------------------------

const userRepository = createCosmosUserRepository<Profile>(usersContainer)
const resetTokenRepository = createCosmosResetTokenRepository(resetTokensContainer)

// ---------------------------------------------------------------------------
// Email sender stub — replace with your SendGrid / SMTP adapter
// ---------------------------------------------------------------------------

const emailSender = {
  sendPasswordResetEmail: async (email: string, rawToken: string): Promise<void> => {
    // TODO: replace with a real email adapter (SendGrid, nodemailer, etc.)
    console.log(`[email] password-reset link for ${email}: ?token=${rawToken}`)
  },
}

// ---------------------------------------------------------------------------
// Auth facade singleton (AuthWithReset — includes requestPasswordReset/resetPassword)
// ---------------------------------------------------------------------------

export const auth = createAuth<Profile>({
  config: {
    jwtSecret: JWT_SECRET,
    tokenExpiresInSeconds: 3600,
    bcryptRounds: 12,
    defaultRoles: ['user'],
    requireVerifiedEmail: false,
    rolePermissions: {
      admin: ['users:read', 'users:write', 'users:delete'],
      user: ['users:read:self'],
    },
  },
  userRepository,
  emailSender,
  resetTokenRepository,
})
