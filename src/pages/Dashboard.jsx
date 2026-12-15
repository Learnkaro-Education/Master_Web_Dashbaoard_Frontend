import { Activity, useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { RefreshCw, AppWindow, LucideGraphPath, ActivityIcon, Bitcoin, ChevronRight, ExternalLink, ChartCandlestick } from "lucide-react";

import { authService } from "../services/authService";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import NoAccess from "../components/NoAccess";
import {
  canOpenDashboard,
  canManageStaff,
} from "../utils/permissions";
import { getApplicationIcon } from "../utils/applicationIcons";
import applicationService from "../services/applicationService";

// Fallback URLs for known applications.
// Prefer the URL returned by the backend dashboard record.
const applicationUrls = {
  crypto: "https://crypto.dilsetrader.in/",
  "crypto-trade": "https://crypto.dilsetrader.in/",
  "market-mover": "https://marketmovers-kappa.vercel.app/",
  "trade-poster": "https://trade.dilsetrader.in/",
};


// const FRONTEND_APPLICATIONS = [
//   {
//     id: "crypto",
//     slug: "crypto",
//     name: "Crypto",
//     icon: Bitcoin,
//     category: "Trading",
//     type: "external",
//     url: "https://crypto.dilsetrader.in/",
//     description: "Access the Crypto trading platform.",
//     is_active: true,
//     order: 1,
//   },
//   {
//     id: "market-mover",
//     slug: "market-mover",
//     name: "Market Mover",
//     icon: ActivityIcon,
//     category: "Trading",
//     type: "external",
//     url: "https://marketmovers-kappa.vercel.app/",
//     description: "Access the Market Mover application.",
//     is_active: true,
//     order: 2,
//   },
//   {
//     id: "trade-poster",
//     slug: "trade-poster",
//     name: "Trade Poster",
//     icon: ChartCandlestick,
//     category: "Trading",
//     type: "external",
//     url: "https://trade.dilsetrader.in/",
//     description: "Access the Trade Poster application.",
//     is_active: true,
//     order: 3,
//   },
// ];

function normalizeDashboardList(data) {
  const user = data?.admin || data?.user || data?.data?.user || {};

  const list =
    data?.dashboards ||
    user?.dashboards ||
    data?.data?.dashboards ||
    [];

  if (!Array.isArray(list)) return [];

  return list
    .filter((item) => item && item.is_active !== false)
    .map((item, index) => {
      const slug = String(
        item.slug || item.code || item.id || `dashboard-${index}`
      ).toLowerCase();

      const knownUrl = applicationUrls[slug];

      return {
        ...item,
        id: item.id ?? slug,
        slug,
        name: item.name || item.title || "Dashboard",
        department: item.department || item.department_name || "Other",
        url: item.url || item.external_url || knownUrl || "",
        type:
          item.type ||
          (item.url || item.external_url || knownUrl ? "external" : "internal"),
        order: item.order ?? item.sort_order ?? index,
      };
    })
    .sort((a, b) => a.order - b.order);
}

function getUser(data) {
  return (
    data?.admin ||
    data?.user ||
    data?.data?.user ||
    data?.data?.admin ||
    null
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const location = useLocation();
  const { dashboardId } = useParams();

  const [user, setUser] = useState(null);
  const [dashboards, setDashboards] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  const [activeDashboard, setActiveDashboard] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [live, setLive] = useState(true);

  const [accessError, setAccessError] = useState(false);


  const loadAccess = useCallback(async (showLoader = false) => {
    if (showLoader) setRefreshing(true);

    try {
      const profileResponse = await authService.getMe();
      const currentUser = getUser(profileResponse);

      if (!currentUser) {
        navigate("/login", { replace: true });
        return;
      }

      setUser(currentUser);

      const isSuperAdmin = canManageStaff(currentUser);

      const response = isSuperAdmin
        ? await applicationService.getAllApplications()
        : await applicationService.getMyApplications();

      // Support common API response formats.
      const applications = Array.isArray(response)
        ? response
        : response?.applications ||
        response?.data?.applications ||
        response?.data?.data?.applications ||
        (Array.isArray(response?.data) ? response.data : []);

      const visibleApplications = applications
        .filter((app) => app && app.is_active !== false)
        .map((app) => ({
          ...app,
          id: app.id,
          slug: app.slug,
          name: app.name,
          category: app.category || "Other",
          type: app.type || "external",
          url: app.url || app.external_url || "",
          description: app.description || "",
          // Convert backend icon names into actual React components.
          // icon:
          //   app.icon === "bitcoin" ? Bitcoin :
          //     app.icon === "activity" ? ActivityIcon :
          //       app.icon === "chart-candlestick" ? ChartCandlestick :
          //         AppWindow,
          icon: getApplicationIcon(app),
        }));

      setDashboards(visibleApplications);
      setAccessError(false);

    } catch (error) {
      console.error("Dashboard access loading failed:", error);

      if (error?.status === 401) {
        navigate("/login", {
          replace: true,
          state: {
            message: "Your session has expired. Please log in again.",
          },
        });
      } else {
        setAccessError(true);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigate]);


  // Load access on entry and after route navigation.
  useEffect(() => {
    loadAccess();
  }, [loadAccess]);

  // Refresh access when user returns to this browser tab.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        loadAccess(true);
      }
    };

    window.addEventListener("focus", onVisibilityChange);
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      window.removeEventListener("focus", onVisibilityChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [loadAccess]);

  // Resolve requested dashboard from the current URL.
  useEffect(() => {
    if (loading || accessError) return;

    if (!dashboardId) {
      setActiveDashboard(null);
      return;
    }

    const match = dashboards.find((item) =>
      String(item.id) === dashboardId ||
      String(item.slug) === dashboardId
    );

    if (!match || !canOpenDashboard(user, match)) {
      setActiveDashboard(null);
      return;
    }

    setActiveDashboard(match);
  }, [dashboardId, dashboards, user, loading, accessError]);

  const handleSelectDashboard = (dashboard) => {
    if (!canOpenDashboard(user, dashboard)) {
      navigate("/no-access");
      return;
    }

    const identifier = dashboard.slug || dashboard.id;

    navigate(`/dashboard/${encodeURIComponent(identifier)}`);
    setMobileOpen(false);
  };

  const closeDashboard = () => {
    navigate("/dashboard");
  };

  const handleLogout = async () => {
    try {
      setLogoutLoading(true);
      await authService.logout();

      navigate("/login", {
        replace: true,
        state: { message: "You have been logged out successfully." },
      });
    } catch (error) {
      console.error("Logout failed:", error);
      window.alert(error.message || "Unable to logout. Please try again.");
    } finally {
      setLogoutLoading(false);
    }
  };

  const applications = useMemo(
    () => dashboards.filter((item) => canOpenDashboard(user, item)),
    [dashboards, user]
  );

  if (loading) {
    return (
      <div className="h-screen bg-[#0b1020] flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="animate-spin mx-auto text-blue-500" size={32} />
          <p className="text-slate-400 mt-4 text-sm">
            Loading your workspace...
          </p>
        </div>
      </div>
    );
  }

  if (accessError) {
    return (
      <div className="h-screen bg-[#0b1020] flex items-center justify-center p-5">
        <div className="text-center max-w-sm">
          <p className="text-white font-semibold">
            Unable to load your workspace
          </p>
          <p className="text-slate-400 text-sm mt-2">
            Please check your connection and try again.
          </p>
          <button
            onClick={() => loadAccess(true)}
            className="mt-5 px-5 py-3 bg-blue-600 rounded-xl text-white text-sm"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  // A URL was entered directly but the user is not assigned to it.
  if (dashboardId && !activeDashboard) {
    return <NoAccess />;
  }

  return (
    <div className="h-screen overflow-hidden bg-[#0b1020] text-white flex">

      <Sidebar
        user={user}
        dashboards={dashboards}
        activeDashboard={activeDashboard}
        onSelectDashboard={handleSelectDashboard}
        onLogout={handleLogout}
        logoutLoading={logoutLoading}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((value) => !value)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onOpenAdmin={() => navigate("/admin")}
        onOpenApplications={() => navigate("/applications")}
        onOpenStaff={() => navigate("/staff")}
        onOpenDepartments={() => navigate("/departments")}
      />

      <main className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">

        <Header
          user={user}
          activeDashboard={activeDashboard}
          onMenuClick={() => setMobileOpen(true)}
          onLogout={handleLogout}
          logoutLoading={logoutLoading}
          live={live}
          onToggleLive={() => setLive((value) => !value)}
          onSettings={() => navigate("/settings")}
          onMyDevices={() => navigate("/my-devices")}
          onCloseDashboard={closeDashboard}
        />

        {/* APPLICATION WORKSPACE */}
        {activeDashboard ? (
          activeDashboard.url ? (
            <section className="flex-1 min-h-0 flex flex-col overflow-hidden bg-white">

              <div className="h-12 shrink-0 px-4 bg-[#151c30] border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span className="text-xs text-slate-300">
                    {activeDashboard.name} Workspace
                  </span>
                </div>

                <button
                  onClick={() =>
                    window.open(
                      activeDashboard.url,
                      "_blank",
                      "noopener,noreferrer"
                    )
                  }
                  className="text-slate-400 hover:text-white hover:cursor-pointer flex items-center justify-center gap-1"
                >
                  Open Separately <ExternalLink size={18} className="inline-block ml-1 -mt-1" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-hidden bg-white">
                <iframe
                  key={activeDashboard.id}
                  src={activeDashboard.url}
                  title={activeDashboard.name}
                  className="block w-full h-full border-0"
                  scrolling="auto"
                  allow="clipboard-read; clipboard-write; fullscreen"
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              </div>
            </section>
          ) : (
            <section className="flex-1 overflow-y-auto p-8">
              <h2 className="text-xl font-semibold">
                {activeDashboard.name}
              </h2>
              <p className="text-slate-400 mt-2">
                This dashboard is assigned, but no page URL is configured.
              </p>
            </section>
          )
        ) : (
          /* APPLICATION HOME */
          <section className="flex-1 min-h-0 overflow-y-auto">
            <div className="max-w-[1500px] mx-auto p-6 md:p-10">

              <div className="mb-10">
                <p className="text-blue-400 text-xs font-semibold tracking-[2px] uppercase">
                  Dil Se Trader Workspace
                </p>

                <h2 className="text-3xl font-bold mt-3">
                  Your Applications
                </h2>

                <p className="text-slate-400 text-sm mt-3 max-w-xl">
                  Open the business applications assigned to your account.
                </p>
              </div>

              {refreshing && (
                <p className="text-xs text-blue-400 mb-4">
                  Updating your access...
                </p>
              )}

              {applications.length === 0 ? (
                <div className="bg-[#151c30] border border-white/[0.08] rounded-2xl p-8 text-center">
                  <AppWindow size={34} className="mx-auto text-slate-500" />
                  <h3 className="font-semibold mt-4">
                    No dashboards assigned yet
                  </h3>
                  <p className="text-sm text-slate-400 mt-2">
                    Please contact your admin.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {applications.map((app) => (
                    <article
                      key={app.id}
                      className="group bg-[#1c2337] border border-white/[0.08] rounded-2xl p-6 transition hover:-translate-y-1 hover:border-blue-500/40 hover:shadow-xl hover:shadow-black/20"
                    >
                      <div className="flex items-start justify-between">
                        <div className="w-14 h-14 rounded-2xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
                          <app.icon size={27} />
                        </div>

                        {app.url && (
                          <span className="text-[10px] font-semibold px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400">
                            <span className="inline-flex items-center gap-1 text-xs">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                              {' '}Connected
                            </span>
                          </span>
                        )}
                      </div>

                      <div className="mt-7">
                        <p className="text-[10px] text-slate-500 font-semibold uppercase tracking-[1.5px]">
                          {app.category || app.department || ""}
                        </p>
                        <h3 className="text-xl font-bold mt-2">
                          {app.name}
                        </h3>

                        <p className="text-sm text-slate-400 leading-6 mt-3 min-h-[48px]">
                          {app.description ||
                            "Open your assigned workspace and tools."}
                        </p>
                      </div>

                      <div className="border-t border-white/[0.08] mt-6 pt-5">
                        <button
                          onClick={() => handleSelectDashboard(app)}
                          className="w-full py-3 rounded-xl text-sm font-semibold bg-blue-600 hover:bg-blue-500 text-white transition flex items-center justify-center gap-2"
                        >
                          Open Application
                          <span><ChevronRight className="w-4 h-4" /></span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

            </div>
          </section>
        )}
      </main>
    </div>
  );
}
