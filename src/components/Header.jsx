import { useState } from "react";
import {
  Menu,
  Settings,
  ChevronDown,
  MonitorSmartphone,
  LogOut,
  Radio,
  ArrowLeft,
  ExternalLink,
} from "lucide-react";

import { can } from "../utils/permissions";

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
    <header className="h-[82px] shrink-0 bg-[#101629] border-b border-white/[0.08] px-4 md:px-7 flex items-center justify-between gap-3 relative z-30">

      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onMenuClick}
          className="text-slate-400 hover:text-white lg:hidden"
          aria-label="Open navigation"
        >
          <Menu size={22} />
        </button>

        {activeDashboard ? (
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onCloseDashboard}
              className="text-slate-400 hover:text-white flex items-center gap-2 text-sm"
            >
              <ArrowLeft size={18} />
              <span className="hidden sm:inline">Back</span>
            </button>

            <div className="w-px h-7 bg-white/10" />

            <div className="min-w-0">
              <h1 className="font-semibold text-sm md:text-base truncate">
                {activeDashboard.name || activeDashboard.title}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Running inside Dil Se Trader
              </p>
            </div>

            {/* {(activeDashboard.url || activeDashboard.external) && (
              <ExternalLink size={14} className="text-slate-500" />
            )} */}
          </div>
        ) : (
          <div className="min-w-0">
            <h1 className="text-base md:text-xl font-bold truncate">
              Hey, {name}.
            </h1>
            <p className="text-xs text-slate-500 mt-1 truncate">
                            Welcome to your workspace
            </p>
          </div>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0">

        {/* SETTINGS */}
        <button
          onClick={onSettings}
          title="Settings"
          className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06]"
        >
          <Settings size={19} />
        </button>

        {/* PROFILE MENU */}
        <div className="relative">
          <button
            onClick={() => setProfileOpen((value) => !value)}
            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-white/[0.06]"
            aria-expanded={profileOpen}
            aria-label="User menu"
          >
            <div className="w-9 h-9 rounded-full bg-blue-500/15 border border-blue-500/20 text-blue-400 flex items-center justify-center font-bold text-sm">
              {name.charAt(0).toUpperCase()}
            </div>
            <ChevronDown size={15} className="text-slate-400 hidden sm:block" />
          </button>

          {profileOpen && (
            <>
              <button
                aria-label="Close user menu"
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setProfileOpen(false)}
              />

              <div className="absolute right-0 top-14 z-50 w-60 bg-[#1b253b] border border-white/10 rounded-xl shadow-2xl p-2">
                <div className="px-3 py-3 border-b border-white/10 mb-2">
                  <p className="text-sm font-semibold text-white truncate">
                    {name}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {department}
                  </p>
                </div>

                {/* <button
                  onClick={() => {
                    setProfileOpen(false);
                    onMyDevices();
                  }}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm text-slate-300 hover:bg-white/[0.06]"
                >
                  <MonitorSmartphone size={17} />
                  My Devices
                </button> */}

                <button
                  onClick={() => {
                    setProfileOpen(false);
                    onLogout();
                  }}
                  disabled={logoutLoading}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-lg text-sm text-red-400 hover:bg-red-500/10 disabled:opacity-50"
                >
                  <LogOut size={17} />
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