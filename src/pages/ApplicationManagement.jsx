
import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AppWindow,
  Search,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  Power,
  Users,
  X,
  Check,
  AlertCircle,
  ExternalLink,
  LayoutGrid,
  List,
  ChevronDown,
} from "lucide-react";

import { authService } from "../services/authService";
import applicationService from "../services/applicationService";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import NoAccess from "../components/NoAccess";
import { canManageStaff } from "../utils/permissions";
import { getApplicationIcon } from "../utils/applicationIcons";

const emptyForm = {
  name: "",
  slug: "",
  category: "Other",
  icon: "app-window",
  type: "external",
  url: "",
  description: "",
  is_active: true,
  sort_order: 0,
};

function getUser(data) {
  return data?.admin || data?.user || data?.data?.user || null;
}

function getDashboards(data) {
  const user = getUser(data);
  const list =
    data?.dashboards ||
    user?.dashboards ||
    data?.data?.dashboards ||
    [];

  return Array.isArray(list)
    ? list.filter((item) => item && item.is_active !== false)
    : [];
}

function getList(response, key) {
  if (Array.isArray(response?.[key])) return response[key];
  if (Array.isArray(response?.data?.[key])) return response.data[key];
  if (Array.isArray(response?.data)) return response.data;
  return [];
}

export default function ApplicationsManagement() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [dashboards, setDashboards] = useState([]);
  const [apps, setApps] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [view, setView] = useState("table");

  const [modal, setModal] = useState("");
  const [editingApp, setEditingApp] = useState(null);
  const [assigningApp, setAssigningApp] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [selectedDepartments, setSelectedDepartments] = useState([]);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async (showRefresh = false) => {
    try {
      if (showRefresh) setRefreshing(true);
      else setLoading(true);

      setError("");
      setSuccess("");

      const profileResponse = await authService.getMe();
      const currentUser = getUser(profileResponse);

      if (!currentUser) {
        navigate("/login", { replace: true });
        return;
      }

      setUser(currentUser);
      setDashboards(getDashboards(profileResponse));

      if (!canManageStaff(currentUser)) {
        return;
      }

      const [appsResponse, departmentsResponse] = await Promise.all([
        applicationService.getAllApplications(),
        applicationService.getDepartments(),
      ]);

      const applicationList = getList(appsResponse, "applications");

      setApps(applicationList);
      setDashboards(
        applicationList.filter((app) => app && app.is_active !== false)
      );
      setDepartments(getList(departmentsResponse, "departments"));
    } catch (err) {
      if (err?.status === 401) {
        navigate("/login", {
          replace: true,
          state: { message: "Your session has expired. Please log in again." },
        });
      } else {
        setError(err.message || "Unable to load applications.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredApps = useMemo(() => {
    const query = search.trim().toLowerCase();

    return apps.filter((app) => {
      const matchesSearch =
        !query ||
        [app.name, app.slug, app.category, app.type, app.description]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query));

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && app.is_active) ||
        (statusFilter === "inactive" && !app.is_active);

      return matchesSearch && matchesStatus;
    });
  }, [apps, search, statusFilter]);

  const activeCount = apps.filter((app) => app.is_active).length;
  const inactiveCount = apps.length - activeCount;
  const assignedCount = apps.filter(
    (app) => (app.departments || []).length > 0
  ).length;

  function openAddModal() {
    setEditingApp(null);
    setForm(emptyForm);
    setError("");
    setModal("form");
  }

  function openEditModal(app) {
    setEditingApp(app);
    setForm({
      name: app.name || "",
      slug: app.slug || "",
      category: app.category || "Other",
      icon: app.icon || "app-window",
      type: app.type || "external",
      url: app.url || "",
      description: app.description || "",
      is_active: app.is_active ?? true,
      sort_order: app.sort_order ?? 0,
    });
    setError("");
    setModal("form");
  }

  function updateField(event) {
    const { name, value, type, checked } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      const payload = {
        ...form,
        name: form.name.trim(),
        slug: form.slug.trim().toLowerCase(),
        url: form.url.trim(),
        sort_order: Number(form.sort_order) || 0,
      };

      if (editingApp) {
        await applicationService.updateApplication(editingApp.id, payload);
        setSuccess("Application updated successfully.");
      } else {
        await applicationService.createApplication(payload);
        setSuccess("Application created successfully.");
      }

      setModal("");
      await loadData(true);
    } catch (err) {
      setError(err.message || "Unable to save application.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(app) {
    try {
      setError("");
      setSuccess("");

      await applicationService.updateStatus(app.id, !app.is_active);
      setSuccess(
        app.is_active
          ? "Application disabled successfully."
          : "Application enabled successfully."
      );

      await loadData(true);
    } catch (err) {
      setError(err.message || "Unable to update application status.");
    }
  }

  async function deleteApp(app) {
    const confirmed = window.confirm(
      `Delete "${app.name}"? Its department assignments may also be removed.`
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await applicationService.deleteApplication(app.id);
      setSuccess("Application deleted successfully.");
      await loadData(true);
    } catch (err) {
      setError(err.message || "Unable to delete application.");
    }
  }

  function openAssignment(app) {
    setAssigningApp(app);
    setSelectedDepartments(
      (app.departments || []).map((department) => Number(department.id))
    );
    setError("");
    setModal("assign");
  }

  function toggleDepartment(id) {
    const departmentId = Number(id);

    setSelectedDepartments((previous) =>
      previous.includes(departmentId)
        ? previous.filter((item) => item !== departmentId)
        : [...previous, departmentId]
    );
  }

  async function saveAssignments() {
    if (!assigningApp) return;

    try {
      setSaving(true);
      setError("");

      await applicationService.assignDepartments(
        assigningApp.id,
        selectedDepartments
      );

      setModal("");
      setSuccess("Department access updated successfully.");
      await loadData(true);
    } catch (err) {
      setError(err.message || "Unable to save department assignments.");
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    try {
      setLogoutLoading(true);
      await authService.logout();
      navigate("/login", {
        replace: true,
        state: { message: "You have been logged out successfully." },
      });
    } catch (err) {
      window.alert(err.message || "Unable to logout. Please try again.");
    } finally {
      setLogoutLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="h-screen bg-[#0b1020] flex items-center justify-center text-white">
        <div className="text-center">
          <RefreshCw size={30} className="mx-auto animate-spin text-blue-500" />
          <p className="mt-4 text-sm text-slate-400">
            Loading application management...
          </p>
        </div>
      </div>
    );
  }

  if (!user) return null;
  if (!canManageStaff(user)) return <NoAccess />;

  return (
    <div className="h-screen overflow-hidden bg-[#0b1020] text-white flex">
      <Sidebar
        user={user}
        dashboards={dashboards}
        activeDashboard={null}
        onSelectDashboard={(dashboard) =>
          navigate(`/dashboard/${encodeURIComponent(dashboard.slug || dashboard.id)}`)
        }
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
          activeDashboard={null}
          onMenuClick={() => setMobileOpen(true)}
          onLogout={handleLogout}
          logoutLoading={logoutLoading}
          onSettings={() => navigate("/settings")}
          onMyDevices={() => navigate("/my-devices")}
          onCloseDashboard={() => navigate("/dashboard")}
        />

        <section className="flex-1 min-h-0 overflow-y-auto">
          <div className="max-w-[1500px] mx-auto p-5 md:p-8 xl:p-10 space-y-7">

            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
              <div>
                <p className="text-blue-400 text-xs font-semibold tracking-[2px] uppercase">
                  {user?.role === "super_admin" || user?.role === "superadmin" ? "Dil Se Trader / Administration" : "Administration"}
                </p>
                <h2 className="text-2xl md:text-3xl font-bold mt-3">
                  Applications Management
                </h2>
                <p className="text-sm text-slate-400 mt-2">
                  Manage applications and control department access from one place.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => loadData(true)}
                  disabled={refreshing}
                  className="flex items-center gap-2 px-4 py-3 rounded-xl border border-white/10 bg-[#151c30] text-slate-300 hover:bg-white/[0.08] text-sm"
                >
                  <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                  Refresh
                </button>

                <button
                  onClick={openAddModal}
                  className="flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-lg shadow-blue-950/30"
                >
                  <Plus size={18} />
                  Add Application
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300">
                <Check size={18} className="shrink-0 mt-0.5" />
                <span>{success}</span>
                <button
                  onClick={() => setSuccess("")}
                  className="ml-auto text-emerald-300/70 hover:text-white"
                  aria-label="Dismiss message"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <StatCard
                icon={AppWindow}
                label="Total Applications"
                value={apps.length}
                detail="Applications in catalog"
              />
              <StatCard
                icon={Power}
                label="Active Applications"
                value={activeCount}
                detail="Available applications"
                accent="text-emerald-400"
              />
              <StatCard
                icon={AlertCircle}
                label="Inactive Applications"
                value={inactiveCount}
                detail="Currently disabled"
                accent="text-amber-400"
              />
              <StatCard
                icon={Users}
                label="Assigned Applications"
                value={assignedCount}
                detail="Assigned to departments"
                accent="text-blue-400"
              />
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#151c30] overflow-hidden">
              <div className="p-5 md:p-6 border-b border-white/[0.08]">
                <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
                  <div>
                    <h3 className="font-semibold text-lg">All Applications</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {filteredApps.length} of {apps.length} applications
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative">
                      <Search
                        size={17}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
                      />
                      <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search applications..."
                        className="w-full sm:w-64 rounded-xl bg-[#0b1020] border border-white/10 pl-10 pr-4 py-3 text-sm text-white outline-none focus:border-blue-500"
                      />
                    </div>

                    <div className="relative">
                      <select
                        value={statusFilter}
                        onChange={(event) => setStatusFilter(event.target.value)}
                        className="appearance-none rounded-xl bg-[#0b1020] border border-white/10 pl-4 pr-12 py-3 text-sm text-slate-300 outline-none focus:border-blue-500 cursor-pointer"
                      >
                        <option value="all">All statuses</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                      <ChevronDown
                        size={16}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                      />
                    </div>

                    <div className="flex rounded-xl border border-white/10 bg-[#0b1020] p-1">
                      <button
                        onClick={() => setView("table")}
                        title="Table view"
                        className={`p-2 rounded-lg ${view === "table" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"}`}
                      >
                        <List size={18} />
                      </button>
                      <button
                        onClick={() => setView("grid")}
                        title="Grid view"
                        className={`p-2 rounded-lg ${view === "grid" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"}`}
                      >
                        <LayoutGrid size={18} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {refreshing && (
                <div className="px-6 py-2 text-xs text-blue-400">
                  Updating application data...
                </div>
              )}

              {filteredApps.length === 0 ? (
                <div className="p-12 text-center">
                  <AppWindow size={36} className="mx-auto text-slate-600" />
                  <h3 className="font-semibold mt-4">No applications found</h3>
                  <p className="text-sm text-slate-500 mt-2">
                    Try another search or add a new application.
                  </p>
                </div>
              ) : view === "table" ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="bg-[#1c253b] text-[10px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-6 py-4">Application</th>
                        <th className="px-5 py-4">Category</th>
                        <th className="px-5 py-4">Type</th>
                        <th className="px-5 py-4">Status</th>
                        <th className="px-5 py-4">Departments</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {filteredApps.map((app) => (
                        <tr key={app.id} className="hover:bg-white/[0.025]">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
                                {(() => {
                                  const Icon = getApplicationIcon(app);
                                  return <Icon size={19} />;
                                })()}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-white">{app.name}</p>
                                <p className="text-xs text-slate-500 mt-1">{app.slug}</p>
                                {app.url && (
                                  <a
                                    href={app.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="mt-1 inline-flex max-w-[250px] items-center gap-1 truncate text-xs text-blue-400 hover:text-blue-300"
                                  >
                                    {app.url}
                                    <ExternalLink size={11} />
                                  </a>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-slate-300">{app.category || "Other"}</td>
                          <td className="px-5 py-4 text-slate-300 capitalize">{app.type || "external"}</td>
                          <td className="px-5 py-4">
                            <StatusPill active={app.is_active} />
                          </td>
                          <td className="px-5 py-4 text-slate-300">
                            {(app.departments || []).length} assigned
                          </td>
                          <td className="px-6 py-4">
                            <ActionButtons
                              app={app}
                              onAssign={openAssignment}
                              onEdit={openEditModal}
                              onToggle={toggleStatus}
                              onDelete={deleteApp}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-5 md:p-6 grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
                  {filteredApps.map((app) => (
                    <article
                      key={app.id}
                      className="rounded-2xl border border-white/[0.08] bg-[#1c253b] p-5 hover:border-blue-500/40 transition"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
                          {(() => {
                            const Icon = getApplicationIcon(app);
                            return <Icon size={23} />;
                          })()}
                        </div>
                        <StatusPill active={app.is_active} />
                      </div>

                      <h3 className="font-semibold text-lg mt-5">{app.name}</h3>
                      <p className="text-xs text-slate-500 mt-1">{app.slug}</p>
                      <p className="text-sm text-slate-400 mt-3 min-h-10">
                        {app.description || "No description provided."}
                      </p>

                      <div className="flex items-center justify-between mt-5 pt-4 border-t border-white/[0.08] text-xs text-slate-400">
                        <span>{app.category || "Other"}</span>
                        <span>{(app.departments || []).length} departments</span>
                      </div>

                      <ActionButtons
                        app={app}
                        onAssign={openAssignment}
                        onEdit={openEditModal}
                        onToggle={toggleStatus}
                        onDelete={deleteApp}
                      />
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      {modal === "form" && (
        <Modal
          title={editingApp ? "Edit Application" : "Add Application"}
          onClose={() => !saving && setModal("")}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Application Name">
              <input
                required
                name="name"
                value={form.name}
                onChange={updateField}
                placeholder="e.g. Crypto"
                className="modal-input"
              />
            </Field>

            <Field label="Slug">
              <input
                required
                name="slug"
                value={form.slug}
                onChange={updateField}
                placeholder="e.g. crypto"
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                className="modal-input"
              />
            </Field>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label="Category">
                <input
                  name="category"
                  value={form.category}
                  onChange={updateField}
                  className="modal-input"
                  placeholder="e.g. Trading"
                />
              </Field>

              <Field label="Application Type">
                <select
                  name="type"
                  value={form.type}
                  onChange={updateField}
                  className="modal-input"
                >
                  <option value="external">External</option>
                  <option value="internal">Internal</option>
                </select>
              </Field>
            </div>

            <Field
              label="Application URL"
              hint={
                form.type === "internal"
                  ? "Optional for internal apps"
                  : undefined
              }
            >
              <input
                type="url"
                name="url"
                value={form.url}
                onChange={updateField}
                placeholder="https://example.com"
                className="modal-input"
              />
            </Field>

            <Field label="Icon name">
              <input
                name="icon"
                value={form.icon}
                onChange={updateField}
                placeholder="app-window"
                className="modal-input"
              />
            </Field>

            <Field label="Description">
              <textarea
                name="description"
                value={form.description}
                onChange={updateField}
                rows={3}
                placeholder="What is this application used for?"
                className="modal-input resize-y"
              />
            </Field>

            <Field label="Sort order">
              <input
                type="number"
                name="sort_order"
                value={form.sort_order}
                onChange={updateField}
                className="modal-input"
              />
            </Field>

            <label className="flex items-center gap-3 text-sm text-slate-300">
              <input
                type="checkbox"
                name="is_active"
                checked={form.is_active}
                onChange={updateField}
                className="accent-blue-500 w-4 h-4"
              />
              Application is active
            </label>

            <div className="flex justify-end gap-3 pt-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => setModal("")}
                className="px-5 py-3 rounded-xl border border-white/10 text-sm text-slate-300 hover:bg-white/[0.06]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold disabled:opacity-50"
              >
                {saving ? "Saving..." : editingApp ? "Save Changes" : "Create Application"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {modal === "assign" && (
        <Modal
          title={`Assign Departments — ${assigningApp?.name || ""}`}
          onClose={() => !saving && setModal("")}
        >
          <p className="text-sm text-slate-400 mb-5">
            Select which departments can access this application.
          </p>

          <div className="max-h-72 overflow-y-auto space-y-2">
            {departments.length === 0 ? (
              <p className="text-sm text-slate-500 p-4 text-center">
                No active departments were returned by the server.
              </p>
            ) : (
              departments.map((department) => (
                <label
                  key={department.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b1020] p-4 cursor-pointer hover:border-blue-500/40"
                >
                  <span className="text-sm text-slate-200">{department.name}</span>
                  <input
                    type="checkbox"
                    checked={selectedDepartments.includes(Number(department.id))}
                    onChange={() => toggleDepartment(department.id)}
                    className="w-4 h-4 accent-blue-500"
                  />
                </label>
              ))
            )}
          </div>

          <div className="flex justify-end gap-3 mt-6">
            <button
              disabled={saving}
              onClick={() => setModal("")}
              className="px-5 py-3 rounded-xl border border-white/10 text-sm text-slate-300"
            >
              Cancel
            </button>
            <button
              disabled={saving}
              onClick={saveAssignments}
              className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-semibold disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Assignments"}
            </button>
          </div>
        </Modal>
      )}

      <style>{`
        .modal-input {
          width: 100%;
          border: 1px solid rgba(255,255,255,.12);
          background: #0b1020;
          color: white;
          border-radius: 12px;
          padding: 11px 13px;
          font-size: 14px;
          outline: none;
        }
        .modal-input:focus {
          border-color: #3b82f6;
        }
        .modal-input::placeholder {
          color: #64748b;
        }
        .modal-input option {
          background: #151c30;
          color: white;
        }
      `}</style>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, detail, accent = "text-blue-400" }) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-[#151c30] p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-400">{label}</p>
        <div className={`w-10 h-10 rounded-xl bg-white/[0.05] flex items-center justify-center ${accent}`}>
          <Icon size={19} />
        </div>
      </div>
      <p className="text-3xl font-bold mt-4">{value}</p>
      <p className="text-xs text-slate-500 mt-1">{detail}</p>
    </div>
  );
}

function StatusPill({ active }) {
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-semibold ${active
      ? "bg-emerald-500/10 text-emerald-400"
      : "bg-slate-500/10 text-slate-400"
      }`}>
      <span className={`w-1.5 h-1.5 rounded-full ${active ? "bg-emerald-400" : "bg-slate-500"}`} />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function ActionButtons({ app, onAssign, onEdit, onToggle, onDelete }) {
  return (
    <div className="flex flex-wrap justify-end gap-2 mt-3">
      <button
        onClick={() => onAssign(app)}
        title="Assign departments"
        className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-blue-400 hover:border-blue-500/40"
      >
        <Users size={16} />
      </button>
      <button
        onClick={() => onEdit(app)}
        title="Edit application"
        className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-blue-400 hover:border-blue-500/40"
      >
        <Pencil size={16} />
      </button>
      <button
        onClick={() => onToggle(app)}
        title={app.is_active ? "Disable application" : "Enable application"}
        className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-amber-400 hover:border-amber-500/40"
      >
        <Power size={16} />
      </button>
      <button
        onClick={() => onDelete(app)}
        title="Delete application"
        className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-red-400 hover:border-red-500/40"
      >
        <Trash2 size={16} />
      </button>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-2">
      <span className="text-xs font-semibold text-slate-400">{label}</span>
      {children}
    </label>
  );
}

function Modal({ title, children, onClose }) {
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-white/10 bg-[#151c30] p-5 md:p-7 shadow-2xl">
        <div className="flex items-center justify-between gap-4 mb-6">
          <h3 className="text-lg font-bold text-white">{title}</h3>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06]"
            aria-label="Close modal"
          >
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
