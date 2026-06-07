import type { Container } from '@azure/cosmos'
import { CosmosUserRepository } from './cosmos-user-repository.js'
import { CosmosResetTokenRepository } from './cosmos-reset-token-repository.js'

export function createCosmosUserRepository<TProfile = Record<string, unknown>>(
  container: Container,
): CosmosUserRepository<TProfile> {
  return new CosmosUserRepository<TProfile>(container)
}

export function createCosmosResetTokenRepository(container: Container): CosmosResetTokenRepository {
  return new CosmosResetTokenRepository(container)
}
