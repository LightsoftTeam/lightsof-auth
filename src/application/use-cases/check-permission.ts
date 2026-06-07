import { can } from '../../domain/role.js'
import type { Role, Permission } from '../../domain/role.js'
import type { CheckPermissionInput } from '../ports/inbound/auth-facade.js'

export interface CheckPermissionConfig {
  rolePermissions: Record<Role, Permission[]>
}

export class CheckPermission {
  private readonly rolePermissions: Record<Role, Permission[]>

  constructor(config: CheckPermissionConfig) {
    this.rolePermissions = config.rolePermissions
  }

  execute(input: CheckPermissionInput): boolean {
    return can(input.roles, input.permission, this.rolePermissions)
  }
}
