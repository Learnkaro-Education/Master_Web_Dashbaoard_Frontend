import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { RefreshCw, AppWindow, ExternalLink, ChevronRight } from "lucide-react";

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
// const applicationUrls = {
//   crypto: "https://crypto.dilsetrader.in/",
//   "crypto-trade": "https://crypto.dilsetrader.in/",
//   "market-mover": "https://marketmovers-kappa.vercel.app/",
//   "trade-poster": "https://trade.dilsetrader.in/",
// };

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

  // Debug: log user passed to Sidebar
  console.log("=== Dashboard passing user to Sidebar ===");
  console.log("User:", user);
  console.log("User role:", user?.role);
  console.log("User permissions:", user?.permissions);
  console.log("=====================");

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
      <div className="h-screen bg-bg-page flex items-center justify-center">
        <div className="text-center">
          <RefreshCw className="animate-spin mx-auto text-brand" size={32} style={{ color: "currentColor" }} />
          <p className="text-secondary mt-4 text-sm">
            Loading your workspace...
          </p>
        </div>
      </div>
    );
  }

  if (accessError) {
    return (
      <div className="h-screen bg-bg-page flex items-center justify-center p-5">
        <div className="text-center max-w-sm">
          <p className="text-primary font-semibold">
            Unable to load your workspace
          </p>
          <p className="text-secondary text-sm mt-2">
            Please check your connection and try again.
          </p>
          <button
            onClick={() => loadAccess(true)}
            className="mt-5 btn btn-primary"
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
    <div className="h-screen overflow-hidden bg-bg-page text-primary flex">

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

      <main className={`flex-1 min-w-0 h-full flex flex-col overflow-hidden lg:transition-all lg:duration-300 ${collapsed ? 'lg:ml-[82px]' : 'lg:ml-[270px]'}`}>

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

              <div className="h-12 shrink-0 px-4 bg-bg-elevated border-b border-border-subtle flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-success" />
                  <span className="text-caption text-secondary">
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
                  className="text-secondary hover:text-primary transition-colors flex items-center gap-1"
                >
                  Open Separately <ExternalLink size={18} className="inline-block ml-1 -mt-1" style={{ color: "currentColor" }} />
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
              <div className="container max-w-2xl mx-auto text-center">
                <div className="w-16 h-16 rounded-2xl bg-brand-muted text-brand flex items-center justify-center mx-auto">
                  <AppWindow size={32} style={{ color: "currentColor" }} />
                </div>
                <h2 className="text-h3 font-semibold mt-6">
                  {activeDashboard.name}
                </h2>
                <p className="text-secondary text-sm mt-2">
                  This dashboard is assigned, but no page URL is configured.
                </p>
                <button
                  onClick={closeDashboard}
                  className="mt-6 btn btn-secondary"
                >
                  Back to Applications
                </button>
              </div>
            </section>
          )
        ) : (
          /* APPLICATION HOME */
          <section className="flex-1 min-h-0 overflow-y-auto">
            <div className="container py-6 md:py-10">

              <div className="mb-10">
                <p className="text-caption text-brand">
                  Dil Se Trader Workspace
                </p>

                <h2 className="text-h2 font-bold mt-2">
                  Your Applications
                </h2>

                <p className="text-secondary text-sm mt-3 max-w-xl">
                  Open the business applications assigned to your account.
                </p>
              </div>

              {refreshing && (
                <p className="text-caption text-brand mb-4">
                  Updating your access...
                </p>
              )}

              {applications.length === 0 ? (
                <div className="card card-padded text-center max-w-md mx-auto">
                  <div className="w-16 h-16 rounded-2xl bg-brand-muted text-brand flex items-center justify-center mx-auto">
                    <AppWindow size={32} style={{ color: "currentColor" }} />
                  </div>
                  <h3 className="text-h4 font-semibold mt-4">
                    No applications assigned yet
                  </h3>
                  <p className="text-secondary text-sm mt-2">
                    Please contact your administrator.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 md:gap-8 lg:gap-8 xl:gap-8">
                  {applications.map((app) => (
                    <article
                      key={app.id}
                      className="card card-interactive card-padded"
                    >
                      <div className="flex items-start justify-between">
                        <div className="w-12 h-12 rounded-lg bg-brand-muted text-brand flex items-center justify-center">
                          <app.icon size={24} style={{ color: "currentColor" }} />
                        </div>

                        {/* {app.url && (
                          <span className="badge badge-success badge-dot" style={{ "--color-dot": "var(--color-success)" }}>
                            <span className="w-1.5 h-1.5 rounded-full" style={{ background: "var(--color-success)" }} />
                            Connected
                          </span>
                        )} */}
                      </div>

                      <div className="mt-5">
                        <p className="text-caption text-muted">
                          {app.category || app.department || ""}
                        </p>
                        <h3 className="text-lg font-semibold mt-1 text-primary">
                          {app.name}
                        </h3>

                        <p className="text-sm text-secondary leading-6 mt-2 min-h-[48px]">
                          {app.description ||
                            "Open your assigned workspace and tools."}
                        </p>
                      </div>

                      <div className="divider mt-5" />

                      <div className="mt-5">
                        <button
                          onClick={() => handleSelectDashboard(app)}
                          className="btn btn-primary btn-full"
                        >
                          Open Application
                          <ChevronRight size={16} style={{ color: "currentColor" }} />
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