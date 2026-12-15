import { LayoutDashboard, Users, TrendingUp, Settings, Wallet, Megaphone, Headset, MoreHorizontal, LogOut, ShieldCheck, ChevronRight, ExternalLink, AppWindow, Bitcoin, Activity, Menu, X, PanelLeftClose, PanelLeftOpen, ChartCandlestick, Building2, UserCheck, } from "lucide-react";
import { canManageStaff, canOpenDashboard } from "../utils/permissions";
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
    const department = dashboard.department || "Other";

    if (!groups[department]) {
      groups[department] = [];
    }

    groups[department].push(dashboard);

    return groups;
  }, {});

  const hasAdminAccess = canManageStaff(user);
  const isSuperAdmin = user?.role === "super_admin" || user?.role === "superadmin";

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
        className={`w-full flex justify-center items-center gap-3 px-3 py-3 rounded-xl text-sm transition ${selected
          ? "bg-blue-600 text-white shadow-lg shadow-blue-950/30 "
          : "text-slate-400 hover:text-white hover:bg-white/[0.06] border border-transparent transition border-white/[0.08]"
          }`}
      >
        <Icon size={19} className="shrink-0" />

        {!collapsed && (
          <>
            <span className="flex-1 text-left truncate">
              {dashboard.name || dashboard.title}
            </span>

            {isExternal && (
              <ExternalLink
                size={13}
                className={selected ? "text-blue-100" : "text-slate-500"}
              />
            )}

            {selected && <ChevronRight size={15} />}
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
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
        />
      )}

      <aside
        className={`
          fixed lg:relative inset-y-0 left-0 z-50
          flex flex-col shrink-0
          bg-[#101629] border-r border-white/[0.08]
          transition-all duration-300
          ${collapsed ? "lg:w-[82px]" : "lg:w-[270px]"}
          w-[270px]
          ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* BRAND */}
        <div className="h-[82px] px-5 flex items-center justify-between border-b border-white/[0.08]">
          <div className="flex items-center gap-3 min-w-0">
            <a href="/" className="w-12 h-12 shrink-0 rounded-full overflow-hidden flex items-center justify-center bg-blake-500/15 border-2 border-white text-blue-400 font-bold hover:border-blue-500 transition scale-100 hover:scale-90">
              <img
                src="/dilsetrader_img.png"
                alt="Dil Se Trader Logo"
                className="w-full h-full object-contain"
                onError={(e) => {
                  e.currentTarget.style.display = "none";
                }}
              />
            </a>

            {!collapsed && (
              <div className="min-w-0">
                <h2 className="font-bold text-lg truncate">
                  Dil Se Trader
                </h2>
                <p className="text-xs text-slate-500 tracking-wider mt-0">
                  MASTER ADMIN
                </p>
              </div>
            )}
          </div>

          <button
            onClick={onCloseMobile}
            className="lg:hidden text-slate-400"
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        {/* PROFILE */}
        {!collapsed && (
          <div className="px-5 py-5 border-b border-white/[0.08]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-blue-500/15 text-blue-400 flex items-center justify-center font-bold border-2 border-blue-500 shrink-0">
                {(isSuperAdmin ? "Dil Se Trader" : user?.name || user?.fullName || user?.full_name || "Employee")
                  .charAt(0)
                  .toUpperCase()}
              </div>

              <div className="min-w-0">
                <p className="text-sm font-semibold truncate">
                  {isSuperAdmin ? "Dil Se Trader" : user?.name || user?.fullName || user?.full_name || "Employee"}
                </p>
                <p className="text-xs text-slate-500 mt-1 truncate">
                  {isSuperAdmin ? "Super Admin" : user?.department || user?.department_name || "Employee"}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* NAVIGATION */}
        <nav className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
          {Object.entries(groupedDashboards).map(
            ([department, items]) => {
              const DepartmentIcon =
                departmentIcons[department] || MoreHorizontal;

              return (
                <section key={department}>
                  {!collapsed && (
                    <div className="px-3 mb-0 flex items-center gap-2">
                      <p className="px-3 mb-3 text-[10px] font-bold tracking-[2px] uppercase text-slate-500 flex items-center gap-2 -ml-3">
                        Web Apps
                      </p>
                      {/* <DepartmentIcon size={13} className="text-slate-500" />
                      <p className="text-[10px] font-bold tracking-[2px] uppercase text-slate-500">
                        {department}
                      </p> */}
                    </div>
                  )}

                  <div className="space-y-2">
                    {items.map(renderDashboard)}
                  </div>
                </section>
              );
            }
          )}

          {dashboards.length === 0 && !collapsed && (
            <p className="px-3 text-xs leading-6 text-slate-500">
              No dashboards assigned to your account.
            </p>
          )}

          {/* ADMIN PANEL */}
          {hasAdminAccess && (
            <section>
              {!collapsed && (
                <p className="px-3 mb-3 text-[10px] font-bold tracking-[2px] uppercase text-slate-500">
                  Administration
                </p>
              )}

              <div className="space-y-2">

                <button
                  title={collapsed ? "Applications Management" : undefined}
                  onClick={() => {
                    onOpenApplications?.();
                    onCloseMobile();
                  }}
                  className="w-full flex items-center justify-center gap-3 px-3 py-3 rounded-xl text-sm text-slate-400 hover:text-white hover:bg-white/[0.06] border border-transparent transition border-white/[0.08] "
                >
                  <AppWindow size={19} />
                  {!collapsed && <span>Applications</span>}
                </button>

                <button
                  title={collapsed ? "Staff Management" : undefined}
                  onClick={() => {
                    onOpenStaff?.();
                    onCloseMobile();
                  }}
                  className="w-full flex items-center justify-center gap-3 px-3 py-3 rounded-xl text-sm text-slate-400 hover:text-white hover:bg-white/[0.06] border border-transparent transition border-white/[0.08] "
                >
                  <UserCheck size={19} />
                  {!collapsed && <span>Staff</span>}
                </button>

                <button
                  title={collapsed ? "Department Management" : undefined}
                  onClick={() => {
                    onOpenDepartments?.();
                    onCloseMobile();
                  }}
                  className="w-full flex items-center justify-center gap-3 px-3 py-3 rounded-xl text-sm text-slate-400 hover:text-white hover:bg-white/[0.06] border border-transparent transition border-white/[0.08] "
                >
                  <Building2 size={19} />
                  {!collapsed && <span>Departments</span>}
                </button>

                {/* <button
                  title={collapsed ? "Admin Panel" : undefined}
                  onClick={() => {
                    onOpenAdmin();
                    onCloseMobile();
                  }}
                  className="w-full flex justify-center items-center gap-3 px-3 py-3 rounded-xl text-sm text-slate-400 hover:text-white hover:bg-white/[0.06] border border-transparent transition border-white/[0.08]"
                >
                  <ShieldCheck size={19} />
                  {!collapsed && <span>Admin Panel</span>}
                </button> */}
              </div>
            </section>
          )}
        </nav>

        {/* FOOTER */}
        <div className="p-4 border-t border-white/[0.08] space-y-2">
          <button
            onClick={onToggleCollapse}
            className="hidden lg:flex w-full justify-start items-center gap-3 px-3 py-3 rounded-xl text-sm text-slate-400 hover:text-white hover:bg-white/[0.06]"
          >
            {collapsed ? (
              <PanelLeftOpen size={19} />
            ) : (
              <PanelLeftClose size={19} />
            )}
            {!collapsed && <span>Collapse sidebar</span>}
          </button>

          <button
            onClick={onLogout}
            disabled={logoutLoading}
            className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm text-red-400 hover:bg-red-500/10 disabled:opacity-50"
          >
            <LogOut size={19} />
            {!collapsed && (
              <span>{logoutLoading ? "Logging out..." : "Logout"}</span>
            )}
          </button>

          {!collapsed && (
            <p className="text-[10px] text-slate-600 text-center pt-2">
              © {new Date().getFullYear()} Dil Se Trader
            </p>
          )}
        </div>
      </aside>
    </>
  );
}
