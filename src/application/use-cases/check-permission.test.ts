import { describe, it, expect, beforeEach } from 'vitest'
import { CheckPermission } from './check-permission.js'

const rolePermissions = {
  user: ['read:own'],
  admin: ['*'],
  editor: ['read:own', 'write:post'],
}

describe('CheckPermission', () => {
  let useCase: CheckPermission

  beforeEach(() => {
    useCase = new CheckPermission({ rolePermissions })
  })

  it('returns true when role grants the permission', () => {
    expect(useCase.execute({ roles: ['editor'], permission: 'write:post' })).toBe(true)
  })

  it('returns false when role does not grant the permission', () => {
    expect(useCase.execute({ roles: ['user'], permission: 'write:post' })).toBe(false)
  })

  it('returns true for admin with wildcard permission', () => {
    expect(useCase.execute({ roles: ['admin'], permission: 'anything:really' })).toBe(true)
  })

  it('returns false for empty roles', () => {
    expect(useCase.execute({ roles: [], permission: 'read:own' })).toBe(false)
  })

  it('returns false for unknown role', () => {
    expect(useCase.execute({ roles: ['ghost'], permission: 'read:own' })).toBe(false)
  })

  it('returns true when one of multiple roles grants the permission', () => {
    expect(useCase.execute({ roles: ['user', 'editor'], permission: 'write:post' })).toBe(true)
  })

  it('is deny-by-default (no matching permission → false)', () => {
    expect(useCase.execute({ roles: ['user'], permission: 'delete:all' })).toBe(false)
  })
})
