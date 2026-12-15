export function getUserPermissions(user) {
  const permissions = user?.permissions;

  if (Array.isArray(permissions)) {
    return permissions;
  }

  if (permissions && typeof permissions === "object") {
    return Object.entries(permissions)
      .filter(([, allowed]) => allowed === true)
      .map(([key]) => key);
  }

  return [];
}

export function can(user, permission) {
  if (!user || !permission) return false;

  // Superadmin has all frontend permissions.
  const role = String(user.role || "").toLowerCase();

  if (["super_admin", "superadmin"].includes(role)) {
    return true;
  }

  const permissions = getUserPermissions(user);

  return (
    permissions.includes("*") ||
    permissions.includes(permission)
  );
}

export function canManageStaff(user) {
  return (
    can(user, "staff.manage") ||
    can(user, "roles.manage") ||
    can(user, "admin.manage") ||
    ["super_admin", "superadmin"].includes(
      String(user?.role || "").toLowerCase()
    )
  );
}

export function canOpenDashboard(user, dashboard) {
  // Super Admin can access every application.
  if (canManageStaff(user)) return true;
  if (!dashboard || dashboard.is_active === false) {
    return false;
  }

  const role = String(user?.role || "").toLowerCase();

  if (["super_admin", "superadmin"].includes(role)) {
    return true;
  }

  // Backend-provided assignments are the source of visibility.
  return true;
}
