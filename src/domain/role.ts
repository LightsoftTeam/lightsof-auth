export type Role = string

export type Permission = string

/**
 * Pure RBAC policy check.
 *
 * @param roles - The roles held by the principal.
 * @param permission - The permission being checked.
 * @param rolePermissions - Map from role name to list of granted permissions.
 *   A role with the wildcard permission `'*'` grants ALL permissions.
 * @returns true if any role grants the permission; false by default (deny-by-default).
 */
export function can(
  roles: Role[],
  permission: Permission,
  rolePermissions: Record<Role, Permission[]>,
): boolean {
  for (const role of roles) {
    const granted = rolePermissions[role]
    if (granted === undefined) continue
    if (granted.includes('*') || granted.includes(permission)) {
      return true
    }
  }
  return false
}
