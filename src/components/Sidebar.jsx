import { LayoutDashboard, Users, TrendingUp, Settings, Wallet, Megaphone, Headset, MoreHorizontal, LogOut, ShieldCheck, ChevronRight, ExternalLink, AppWindow, Bitcoin, Activity, Menu, X, PanelLeftClose, PanelLeftOpen, ChartCandlestick, Building2, UserCheck } from "lucide-react";
import { canManageStaff, canOpenDashboard, can } from "../utils/permissions";
import { getApplicationIcon } from "../utils/applicationIcons";

const departmentIcons = {
  HR: Users,
  Sales: TrendingUp,
  Operations: Settings,
  Finance: Wallet,
  Marketing: Megaphone,
  Support: Headset,
  Other: MoreHorizontal,
};

const dashboardIcons = {
  crypto: Bitcoin,
  "crypto-trade": Bitcoin,
  "market-mover": Activity,
  "trade-poster": ChartCandlestick,
};

function getDashboardIcon(dashboard) {
  const key = String(
    dashboard.slug || dashboard.code || dashboard.id || ""
  ).toLowerCase();

  return dashboardIcons[key] || LayoutDashboard;
}

export default function Sidebar({
  user,
  dashboards = [],
  activeDashboard,
  onSelectDashboard,
  onLogout,
  logoutLoading,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenAdmin,
  onOpenApplications,
  onOpenStaff,
  onOpenDepartments,
}) {
  const groupedDashboards = dashboards.reduce((groups, dashboard) => {
    const department = dashboard.department || "Web Apps";

    if (!groups[department]) {
      groups[department] = [];
    }

    groups[department].push(dashboard);

    return groups;
  }, {});

  const hasAdminAccess = canManageStaff(user);
  const isSuperAdmin = user?.role === "super_admin" || user?.role === "superadmin";
  const canReadApps = isSuperAdmin || can(user, "applications.read");
  const canReadStaff = isSuperAdmin || can(user, "staff.read") || can(user, "staff.manage");
  const canReadDepartments = isSuperAdmin || can(user, "departments.read") || can(user, "departments.manage");
  const canManageApps = isSuperAdmin || can(user, "applications.manage");
  const canManageStaffPerm = isSuperAdmin || can(user, "staff.manage");
  const canManageDepartments = isSuperAdmin || can(user, "departments.manage");
  // Show admin nav only if user has manage permissions (not just read-only)
  const hasAnyAdminNav = isSuperAdmin || canManageApps || canManageStaffPerm || canManageDepartments;

  // Debug logging - ALWAYS log to see what's happening at render time
  console.log("=== Sidebar RENDER ===");
  console.log("User:", user);
  console.log("User role:", user?.role);
  console.log("isSuperAdmin:", isSuperAdmin);
  console.log("canReadApps:", canReadApps);
  console.log("canReadStaff:", canReadStaff);
  console.log("canReadDepartments:", canReadDepartments);
  console.log("canManageApps:", canManageApps);
  console.log("canManageStaffPerm:", canManageStaffPerm);
  console.log("canManageDepartments:", canManageDepartments);
  console.log("hasAnyAdminNav:", hasAnyAdminNav);
  console.log("User permissions:", user?.permissions);
  // console.log("getUserPermissions:", require("../utils/permissions").getUserPermissions(user));
  console.log("=====================");

  const renderDashboard = (dashboard) => {
    if (!canOpenDashboard(user, dashboard)) return null;

    const Icon = getApplicationIcon(dashboard);
    const selected =
      activeDashboard?.id === dashboard.id ||
      activeDashboard?.slug === dashboard.slug;

    const isExternal =
      dashboard.type === "external" ||
      dashboard.external === true ||
      Boolean(dashboard.url);

    return (
      <button
        key={dashboard.id || dashboard.slug}
        title={collapsed ? dashboard.name : undefined}
        onClick={() => {
          onSelectDashboard(dashboard);
          onCloseMobile();
        }}
        className={`
          w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 active:scale-95
          ${selected
            ? "bg-brand text-text-inverse shadow-brand"
            : "text-secondary hover:text-primary hover:bg-bg-card-hover border border-transparent"
          }
          ${collapsed ? "justify-center" : "justify-start"}
        `}
        style={{ "--color-inverse": "var(--color-text-text-inverse)" }}
      >
        <Icon size={18} className="shrink-0" style={{ color: "currentColor" }} />

        {!collapsed && (
          <>
            <span className="flex-1 text-left truncate">
              {dashboard.name || dashboard.title}
            </span>

            {isExternal && (
              <ExternalLink
                size={12}
                className={selected ? "text-brand" : "text-muted"}
                style={{ color: "currentColor" }}
              />
            )}

            {selected && <ChevronRight size={14} style={{ color: "currentColor" }} />}
          </>
        )}
      </button>
    );
  };

  return (
    <>
      {mobileOpen && (
        <button
          aria-label="Close sidebar"
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        className={`
          fixed lg:relative inset-y-0 left-0 z-50
          flex flex-col shrink-0 overflow-hidden
          bg-bg-elevated border-r border-border-subtle
          transition-all duration-300
          w-[270px]
          ${collapsed ? "lg:w-[82px]" : "lg:w-[270px]"}
          ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* BRAND */}
        <div className="h-[82px] px-5 flex items-center justify-between border-b border-border-subtle">
          <div className="flex items-center gap-3 min-w-0">
            <a href="/" className="w-10 h-10 shrink-0 rounded-full overflow-hidden flex items-center justify-center bg-brand-muted border-2 border-brand text-brand font-bold hover:border-brand-strong hover:scale-95 transition-transform duration-150">
              <img
                src="/dilsetrader_logo.jpg"
                alt="Dil Se Trader Logo"
                className="w-full h-full object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            </a>

            {!collapsed && (
              <div className="min-w-0">
                <a href="/" className="font-semibold! italic text-md truncate text-primary">
                  <b>Dil Se Trader</b>
                </a>
                <p className="text-caption text-muted mt-0.5">
                  Master Admin
                </p>
              </div>
            )}
          </div>

          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-bg-card-hover active:scale-95 transition-all duration-150 active:scale-95"
            aria-label="Close navigation"
          >
            <X size={20} style={{ color: "currentColor" }} />
          </button>
        </div>

        {/* PROFILE */}
        {!collapsed && (
          <div className="px-5 py-4 border-b border-border-subtle">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-brand-muted text-brand flex items-center justify-center font-semibold text-sm border-2 border-brand shrink-0">
                {(isSuperAdmin ? "Dil Se Trader" : user?.name || user?.fullName || user?.full_name || "Employee")
                  .charAt(0)
                  .toUpperCase()}
              </div>

              <div className="min-w-0">
                <p className="text-sm font-medium truncate text-primary">
                  {isSuperAdmin ? "Dil Se Trader" : user?.name || user?.fullName || user?.full_name || "Employee"}
                </p>
                <p className="text-caption text-muted mt-1 truncate">
                  {isSuperAdmin ? "Super Admin" : user?.department || user?.department_name || "Employee"}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* NAVIGATION */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {Object.entries(groupedDashboards).map(
            ([department, items]) => {
              const DepartmentIcon =
                departmentIcons[department] || MoreHorizontal;

              return (
                <section key={department}>
                  {!collapsed && (
                    <div className="px-2 mb-2 flex items-center gap-2">
                      <p className="text-caption text-muted flex items-center gap-2">
                        {department}
                      </p>
                    </div>
                  )}

                  <div className="space-y-1">
                    {items.map(renderDashboard)}
                  </div>
                </section>
              );
            }
          )}

          {dashboards.length === 0 && !collapsed && (
            <p className="px-3 text-caption text-muted">
              No applications assigned
            </p>
          )}

          {/* ADMIN PANEL */}
          {hasAnyAdminNav && (
            <section>
              {!collapsed && (
                <p className="px-2 mb-2 text-caption text-muted">
                  Administration Controls
                </p>
              )}

              <div className="space-y-1">
                {canReadApps && (
                  <button
                    title={collapsed ? "Applications Management" : undefined}
                    onClick={() => {
                      onOpenApplications?.();
                      onCloseMobile();
                    }}
                    className={`
                      w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-secondary hover:text-primary hover:bg-bg-card-hover transition-all duration-150 active:scale-95
                      ${collapsed ? "justify-center" : "justify-start"}
                    `}
                  >
                    <AppWindow size={18} style={{ color: "currentColor" }} />
                    {!collapsed && <span>Applications</span>}
                  </button>
                )}

                {canReadStaff && (
                  <button
                    title={collapsed ? "Staff Management" : undefined}
                    onClick={() => {
                      onOpenStaff?.();
                      onCloseMobile();
                    }}
                    className={`
                      w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-secondary hover:text-primary hover:bg-bg-card-hover transition-all duration-150 active:scale-95
                      ${collapsed ? "justify-center" : "justify-start"}
                    `}
                  >
                    <UserCheck size={18} style={{ color: "currentColor" }} />
                    {!collapsed && <span>Staff</span>}
                  </button>
                )}

                {canReadDepartments && (
                  <button
                    title={collapsed ? "Department Management" : undefined}
                    onClick={() => {
                      onOpenDepartments?.();
                      onCloseMobile();
                    }}
                    className={`
                      w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-secondary hover:text-primary hover:bg-bg-card-hover transition-all duration-150 active:scale-95
                      ${collapsed ? "justify-center" : "justify-start"}
                    `}
                  >
                    <Building2 size={18} style={{ color: "currentColor" }} />
                    {!collapsed && <span>Departments</span>}
                  </button>
                )}
              </div>
            </section>
          )}
        </nav>

        {/* FOOTER */}
        <div className="p-3 border-t border-border-subtle space-y-1.5">
          <button
            onClick={onToggleCollapse}
            className="hidden lg:flex w-full items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-secondary hover:text-primary hover:bg-bg-card-hover active:scale-95 transition-all duration-150 active:scale-95"
          >
            {collapsed ? (
              <PanelLeftOpen size={18} style={{ color: "currentColor" }} />
            ) : (
              <PanelLeftClose size={18} style={{ color: "currentColor" }} />
            )}
            {!collapsed && <span>Collapse</span>}
          </button>

          <button
            onClick={onLogout}
            disabled={logoutLoading}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-danger hover:bg-danger-muted disabled:opacity-50 transition-all duration-150 active:scale-95"
          >
            <LogOut size={18} style={{ color: "currentColor" }} />
            {!collapsed && (
              <span>{logoutLoading ? "Logging out..." : "Logout"}</span>
            )}
          </button>

          {!collapsed && (
            <p className="text-caption text-muted text-center pt-1">
              © {new Date().getFullYear()} Dil Se Trader
            </p>
          )}
        </div>
      </aside>
    </>
  );
}