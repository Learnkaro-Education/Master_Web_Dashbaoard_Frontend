// Frontend permission helpers.
// Sections: applications, staff, departments. Actions: read, create, update, delete.
// Nothing is granted by default. Create/Update/Delete automatically imply Read.
export const RESOURCES = ["applications", "staff", "departments"];
export const ACTIONS = ["read", "create", "update", "delete"];
// Order shown in the permission UI.
export const UI_ACTIONS = ["read", "update", "create", "delete"];
const WRITE_ACTIONS = ["create", "update", "delete"];

export const RESOURCE_LABELS = {
  applications: "Applications",
  staff: "Staff",
  departments: "Departments",
};

export function isSuperAdmin(user) {
  return ["super_admin", "superadmin"].includes(
    String(user?.role || "").toLowerCase()
  );
}

// Map of "<resource>.<action>" -> true for what the user has (with Read implied by any write).
export function getUserPermissions(user) {
  const raw = user?.permissions;
  const map = {};

  if (Array.isArray(raw)) {
    raw.forEach((key) => {
      map[key] = true;
    });
  } else if (raw && typeof raw === "object") {
    Object.entries(raw).forEach(([key, allowed]) => {
      if (allowed === true) map[key] = true;
    });
  }

  RESOURCES.forEach((resource) => {
    if (WRITE_ACTIONS.some((action) => map[`${resource}.${action}`])) {
      map[`${resource}.read`] = true;
    }
  });

  return map;
}

export function can(user, permission) {
  if (!user || !permission) return false;
  if (isSuperAdmin(user)) return true;
  return getUserPermissions(user)[permission] === true;
}

// Can the user open this section's page at all (view-only or more)?
export function canViewSection(user, resource) {
  return can(user, `${resource}.read`);
}

// Administration Controls are visible only if the user can read at least one section.
export function canSeeAdministration(user) {
  return RESOURCES.some((resource) => canViewSection(user, resource));
}

// Only the Super Admin can assign permissions.
export function canAssignPermissions(user) {
  return isSuperAdmin(user);
}

// Dashboard apps are whatever the backend assigned (department apps) and are active.
export function canOpenDashboard(user, dashboard) {
  return Boolean(user) && Boolean(dashboard) && dashboard.is_active !== false;
}

// Builds a full 12-key permission map from a stored one (nothing granted by default).
export function buildPermissionState(stored) {
  const state = {};
  RESOURCES.forEach((resource) => {
    ACTIONS.forEach((action) => {
      state[`${resource}.${action}`] = stored?.[`${resource}.${action}`] === true;
    });
    if (WRITE_ACTIONS.some((action) => state[`${resource}.${action}`])) {
      state[`${resource}.read`] = true;
    }
  });
  return state;
}

// Ticking Create/Update/Delete auto-ticks Read. Read can't be cleared while another is ticked.
export function changePermission(state, resource, action, checked) {
  const next = { ...state, [`${resource}.${action}`]: checked };

  if (WRITE_ACTIONS.includes(action) && checked) {
    next[`${resource}.read`] = true;
  }

  if (action === "read" && !checked) {
    const hasWrite = WRITE_ACTIONS.some((a) => next[`${resource}.${a}`]);
    if (hasWrite) next[`${resource}.read`] = true;
  }

  return next;
}

const SHORT_LABELS = { applications: "Apps", staff: "Staff", departments: "Depts" };
const SHORT_ACTIONS = { read: "R", update: "U", create: "C", delete: "D" };

// e.g. "Apps: R/U · Staff: R". Returns "No access" when nothing is assigned.
export function summarizePermissions(permissions) {
  const parts = RESOURCES.map((resource) => {
    const letters = UI_ACTIONS.filter(
      (action) => permissions?.[`${resource}.${action}`] === true
    ).map((action) => SHORT_ACTIONS[action]);
    return letters.length ? `${SHORT_LABELS[resource]}: ${letters.join("/")}` : null;
  }).filter(Boolean);

  return parts.length ? parts.join(" · ") : "No access";
}
