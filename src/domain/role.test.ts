import { describe, it, expect } from 'vitest'
import { can } from './role.js'

const permissions: Record<string, string[]> = {
  admin: ['users:read', 'users:write', 'users:delete'],
  editor: ['users:read', 'users:write'],
  viewer: ['users:read'],
  superadmin: ['*'],
}

describe('can() — pure RBAC policy', () => {
  it('grants a permission when the role has it listed', () => {
    expect(can(['editor'], 'users:write', permissions)).toBe(true)
  })

  it('denies a permission the role does not have', () => {
    expect(can(['viewer'], 'users:write', permissions)).toBe(false)
  })

  it('grants a permission when one of multiple roles has it', () => {
    expect(can(['viewer', 'editor'], 'users:write', permissions)).toBe(true)
  })

  it('denies by default when the roles list is empty', () => {
    expect(can([], 'users:read', permissions)).toBe(false)
  })

  it('denies when no roles are in the permissions map', () => {
    expect(can(['unknown-role'], 'users:read', permissions)).toBe(false)
  })

  it('wildcard * grants any permission', () => {
    expect(can(['superadmin'], 'any:arbitrary:permission', permissions)).toBe(true)
  })

  it('wildcard * grants even a permission not listed elsewhere', () => {
    expect(can(['superadmin'], 'users:delete', permissions)).toBe(true)
  })

  it('deny-by-default: permission not in map for any role returns false', () => {
    expect(can(['admin'], 'billing:write', permissions)).toBe(false)
  })
})
