import { useState } from "react";
import { Menu, ChevronDown, MonitorSmartphone, LogOut, ArrowLeft, Moon, Sun, Settings, X, Bell } from "lucide-react";

import { can } from "../utils/permissions";
import { useTheme } from "../context/ThemeContext";

function TradeActions({ user }) {
  return (
    <div>
      {can(user, "trade.view") && (
        <button>View Trade</button>
      )}

      {can(user, "trade.approve") && (
        <button>Approve Trade</button>
      )}

      {can(user, "trade.send_to_algoapp") && (
        <button>Send to AlgoApp</button>
      )}
    </div>
  );
}

export default function Header({
  user,
  activeDashboard,
  onMenuClick,
  onLogout,
  logoutLoading,
  live,
  onToggleLive,
  onSettings,
  onMyDevices,
  onCloseDashboard,
}) {
  const [profileOpen, setProfileOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();

  const isSuperAdmin = user?.role === "super_admin" || user?.role === "superadmin";

  const name =
    isSuperAdmin
      ? "Dil Se Trader"
      : user?.name || user?.fullName || user?.full_name || "Employee";

  const department =
    isSuperAdmin
      ? "Super Admin"
      : user?.department || user?.department_name || "Employee";

  return (
    <header className="h-[82px] shrink-0 bg-bg-elevated/80 backdrop-blur-lg border-b border-border-subtle px-4 md:px-6 flex items-center justify-between gap-4 relative z-30">
      <div className="flex items-center gap-4 min-w-0">
        <button
          onClick={onMenuClick}
          className="p-1.5 rounded-lg text-secondary hover:text-primary hover:bg-bg-card-hover active:scale-95 lg:hidden"
          aria-label="Open navigation"
        >
          <Menu size={22} style={{ color: "currentColor" }} />
        </button>

        {activeDashboard ? (
          <div className="flex items-center gap-4 min-w-0">
            <button
              onClick={onCloseDashboard}
              className="btn btn-ghost btn-sm"
            >
              <ArrowLeft size={18} style={{ color: "currentColor" }} />
              <span className="hidden sm:inline">Back</span>
            </button>

            <div className="w-px h-7 bg-border-subtle" />

            <div className="min-w-0">
              <h1 className="font-semibold text-sm md:text-base truncate text-primary">
                {activeDashboard.name || activeDashboard.title}
              </h1>
              <p className="text-caption text-muted mt-1">
                Running in Dil Se Trader
              </p>
            </div>
          </div>
        ) : (
          <div className="min-w-0">
            <h1 className="text-base md:text-lg font-semibold truncate text-primary">
              Hey, {name}.
            </h1>
            <p className="text-caption text-muted mt-1 truncate">
              Welcome to your workspace
            </p>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* THEME TOGGLE */}
        <button
          onClick={toggleTheme}
          className="btn btn-ghost btn-icon"
          aria-label="Toggle theme"
          title="Toggle theme"
        >
          <Sun size={19} className={theme === "dark" ? "block" : "hidden"} style={{ color: "currentColor" }} />
          <Moon size={19} className={theme === "light" ? "block" : "hidden"} style={{ color: "currentColor" }} />
        </button>

        {/* PROFILE MENU */}
        <div className="relative">
          <button
            onClick={() => setProfileOpen((value) => !value)}
            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-bg-card-hover active:scale-95 transition-colors"
            aria-expanded={profileOpen}
            aria-label="User menu"
          >
            <div className="w-9 h-9 rounded-full bg-brand-muted border border-brand text-brand flex items-center justify-center font-semibold text-sm">
              {name.charAt(0).toUpperCase()}
            </div>
            <ChevronDown size={15} className="text-muted hidden sm:block" style={{ color: "currentColor" }} />
          </button>

          {profileOpen && (
            <>
              <button
                aria-label="Close user menu"
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setProfileOpen(false)}
              />

              <div className="absolute right-0 top-full mt-2 z-50 w-56 bg-bg-card border border-border-default rounded-xl shadow-xl p-2">
                <div className="px-3 py-3 border-b border-border-subtle mb-2">
                  <p className="text-sm font-semibold text-primary truncate">
                    {name}
                  </p>
                  <p className="text-caption text-muted mt-1">
                    {department}
                  </p>
                </div>

                {/* <button
                  onClick={() => {
                    setProfileOpen(false);
                    onSettings?.();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-secondary hover:bg-bg-card-hover active:scale-95 transition-colors"
                >
                  <Settings size={17} style={{ color: "currentColor" }} />
                  Settings
                </button>

                <button
                  onClick={() => {
                    setProfileOpen(false);
                    onMyDevices?.();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-secondary hover:bg-bg-card-hover active:scale-95 transition-colors"
                >
                  <MonitorSmartphone size={17} style={{ color: "currentColor" }} />
                  My Devices
                </button> */}

                {/* <div className="divider my-2" /> */}

                <button
                  onClick={() => {
                    setProfileOpen(false);
                    onLogout();
                  }}
                  disabled={logoutLoading}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-danger hover:bg-danger-muted active:scale-95 disabled:opacity-50 transition-colors"
                >
                  <LogOut size={17} style={{ color: "currentColor" }} />
                  {logoutLoading ? "Logging out..." : "Logout"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}