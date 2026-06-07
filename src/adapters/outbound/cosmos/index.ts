export { CosmosUserRepository } from './cosmos-user-repository.js'
export { CosmosResetTokenRepository } from './cosmos-reset-token-repository.js'

// ---------------------------------------------------------------------------
// Optional factory helpers — convenience wrappers for consumers that already
// have an @azure/cosmos Container reference.
// ---------------------------------------------------------------------------

export { createCosmosUserRepository, createCosmosResetTokenRepository } from './cosmos-factories.js'
