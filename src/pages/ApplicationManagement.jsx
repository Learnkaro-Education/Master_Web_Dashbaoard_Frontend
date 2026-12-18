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
import { isSuperAdmin as checkSuperAdmin, can } from "../utils/permissions";
import { applicationIconOptions, getApplicationIcon, ApplicationIcon } from "../utils/applicationIcons";
import { sortApplications } from "../utils/applicationOrder";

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

      const superAdmin = checkSuperAdmin(currentUser);

      // Catalog (read is available to everyone), the staff member's own assigned apps
      // for the sidebar, and departments for the assign-departments modal.
      const [appsResponse, myAppsResponse, departmentsResponse] = await Promise.all([
        applicationService.getAllApplications(),
        superAdmin ? Promise.resolve(null) : applicationService.getMyApplications(),
        // Departments are needed only for "Assign Departments" and require Departments read.
        can(currentUser, "departments.read")
          ? applicationService.getDepartments()
          : Promise.resolve(null),
      ]);

      const applicationList = getList(appsResponse, "applications");
      const sidebarList = myAppsResponse
        ? getList(myAppsResponse, "applications")
        : applicationList;

      setApps(sortApplications(applicationList));
      setDashboards(sortApplications(sidebarList.filter((app) => app && app.is_active !== false)));
      setDepartments(departmentsResponse ? getList(departmentsResponse, "departments") : []);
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

  // Debug: log user passed to Sidebar
  console.log("=== ApplicationManagement passing user to Sidebar ===");
  console.log("User:", user);
  console.log("User role:", user?.role);
  console.log("User permissions:", user?.permissions);
  console.log("=====================");

  // Adding an app grows the catalog by one, so a new app may use up to apps.length + 1.
  const maxSortOrder = editingApp ? apps.length : apps.length + 1;

  function openAddModal() {
    setEditingApp(null);
    setForm({ ...emptyForm, sort_order: String(apps.length) });
    setError("");
    setModal("form");
  }

  function openEditModal(app) {
    setEditingApp(app);
    setForm({
      name: app.name || "",
      slug: app.slug || "",
      category: app.category || "Other",
      icon: applicationIconOptions.includes(app.icon) ? app.icon : "app-window",
      type: app.type || "external",
      url: app.url || "",
      description: app.description || "",
      is_active: app.is_active ?? true,
      sort_order: String(Math.min(Math.max(Number(app.sort_order) || 0, 0), apps.length)),
    });
    setError("");
    setModal("form");
  }

  function updateField(event) {
    const { name, value, type, checked } = event.target;

    if (name === "sort_order") {
      // Digits only, never negative, never above the allowed maximum.
      const digits = value.replace(/\D/g, "").slice(0, 6);
      const clamped = digits === "" ? "" : String(Math.min(Number(digits), maxSortOrder));
      setForm((previous) => ({ ...previous, sort_order: clamped }));
      return;
    }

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

      const sortOrder = form.sort_order === "" ? 0 : Number(form.sort_order);

      if (!Number.isInteger(sortOrder) || sortOrder < 0 || sortOrder > maxSortOrder) {
        setError(`Sort order must be a whole number from 0 to ${maxSortOrder}.`);
        return;
      }

      const payload = {
        ...form,
        name: form.name.trim(),
        slug: form.slug.trim().toLowerCase(),
        url: form.url.trim(),
        sort_order: sortOrder,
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
      <div className="h-screen bg-bg-page flex items-center justify-center text-primary">
        <div className="text-center">
          <RefreshCw size={30} className="mx-auto animate-spin text-brand" />
          <p className="mt-4 text-sm text-muted">
            Loading application management...
          </p>
        </div>
      </div>
    );
  }

  if (!user) return null;
  if (!can(user, "applications.read")) return <NoAccess />;

  return (
    <div className="h-screen overflow-hidden bg-bg-page text-primary flex">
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

      <main className={`flex-1 min-w-0 h-full flex flex-col overflow-hidden lg:transition-all lg:duration-300 ${collapsed ? 'lg:ml-[82px]' : 'lg:ml-[270px]'}`}>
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
          <div className="container py-5 md:py-8 lg:py-10 space-y-7">

            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
              <div>
                <p className="text-caption text-brand">
                  {user?.role === "super_admin" || user?.role === "superadmin" ? "Dil Se Trader / Administration" : "Administration"}
                </p>
                <h2 className="text-h2 font-bold mt-3">
                  Applications Management
                </h2>
                <p className="text-sm text-muted mt-2">
                  Manage applications and control department access from one place.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={() => loadData(true)}
                  disabled={refreshing}
                  className="btn btn-secondary btn-sm"
                >
                  <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
                  Refresh
                </button>

                {can(user, "applications.create") && (
                  <button
                    onClick={openAddModal}
                    className="btn btn-primary btn-sm"
                  >
                    <Plus size={18} />
                    Add Application
                  </button>
                )}
              </div>
            </div>

            {error && (
              <div className="alert alert-danger">
                <AlertCircle size={18} className="shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="alert alert-success flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <Check size={18} className="shrink-0 mt-0.5" />
                  <span>{success}</span>
                </div>
                <button
                  onClick={() => setSuccess("")}
                  className="text-brand/70 hover:text-primary"
                  aria-label="Dismiss message"
                >
                  <X size={16} />
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="stat-card">
                <div className="stat-icon stat-icon-brand">
                  <AppWindow size={19} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Total Applications</p>
                  <p className="stat-value">{apps.length}</p>
                  <p className="stat-detail">Applications in catalog</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon stat-icon-success">
                  <Power size={19} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Active Applications</p>
                  <p className="stat-value">{activeCount}</p>
                  <p className="stat-detail">Available applications</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon stat-icon-warning">
                  <AlertCircle size={19} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Inactive Applications</p>
                  <p className="stat-value">{inactiveCount}</p>
                  <p className="stat-detail">Currently disabled</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon stat-icon-brand">
                  <Users size={19} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Assigned Applications</p>
                  <p className="stat-value">{assignedCount}</p>
                  <p className="stat-detail">Assigned to departments</p>
                </div>
              </div>
            </div>

            <div className="card card-bordered">
              <div className="card-header">
                <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 pb-4">
                  <div>
                    <h3 className="card-title">All Applications</h3>
                    <p className="text-caption text-muted mt-1">
                      {filteredApps.length} of {apps.length} applications
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="field field-with-icon w-full sm:w-64">
                      <Search size={17} className="field-icon" />
                      <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search applications..."
                        className="field-input"
                      />
                    </div>

                    <div className="field w-full sm:w-40">
                      <select
                        value={statusFilter}
                        onChange={(event) => setStatusFilter(event.target.value)}
                        className="field-select"
                      >
                        <option value="all">All statuses</option>
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>

                    <div className="btn-group" role="group" aria-label="View options">
                      <button
                        onClick={() => setView("table")}
                        title="Table view"
                        className={`btn btn-ghost btn-sm ${view === "table" ? "btn-primary" : ""}`}
                      >
                        <List size={18} />
                      </button>
                      <button
                        onClick={() => setView("grid")}
                        title="Grid view"
                        className={`btn btn-ghost btn-sm ${view === "grid" ? "btn-primary" : ""}`}
                      >
                        <LayoutGrid size={18} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {refreshing && (
                <div className="px-6 py-2 text-xs text-brand">
                  Updating application data...
                </div>
              )}

              {filteredApps.length === 0 ? (
                <div className="card-body empty-state">
                  <AppWindow size={36} className="empty-state-icon" />
                  <h3 className="empty-state-title">No applications found</h3>
                  <p className="empty-state-description">
                    Try another search or add a new application.
                  </p>
                </div>
              ) : view === "table" ? (
                <div className="table-wrapper">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Application</th>
                        <th>Category</th>
                        <th>Type</th>
                        <th>Status</th>
                        <th>Departments</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredApps.map((app) => (
                        <tr key={app.id}>
                          <td>
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-brand-muted text-brand flex items-center justify-center">
                                {(() => {
                                  const Icon = getApplicationIcon(app);
                                  return <Icon size={19} />;
                                })()}
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-primary">{app.name}</p>
                                <p className="text-caption text-muted mt-1 lowercase!">{app.slug}</p>
                                {app.url && (
                                  <a
                                    href={app.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="mt-1 inline-flex max-w-[250px] items-center gap-1 truncate text-caption text-brand lowercase! hover:text-brand-muted"
                                  >
                                    {app.url}
                                    <ExternalLink size={11} />
                                  </a>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="text-secondary">{app.category || "Other"}</td>
                          <td className="text-secondary capitalize">{app.type || "external"}</td>
                          <td>
                            <span className={`badge ${app.is_active ? "badge-success" : "badge-neutral"}`}>
                              {app.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="text-secondary">
                            {(app.departments || []).length} assigned
                          </td>
                          <td className="text-right">
                            <div className="flex flex-wrap justify-end gap-2">
                              {can(user, "applications.update") && can(user, "departments.read") && (
                                <button
                                  onClick={() => openAssignment(app)}
                                  title="Assign departments"
                                  className="btn btn-ghost btn-sm"
                                >
                                  <Users size={16} />
                                </button>
                              )}
                              {can(user, "applications.update") && (
                                <button
                                  onClick={() => openEditModal(app)}
                                  title="Edit application"
                                  className="btn btn-ghost btn-sm"
                                >
                                  <Pencil size={16} />
                                </button>
                              )}
                              {can(user, "applications.update") && (
                                <button
                                  onClick={() => toggleStatus(app)}
                                  title={app.is_active ? "Disable application" : "Enable application"}
                                  className="btn btn-ghost btn-sm"
                                >
                                  <Power size={16} />
                                </button>
                              )}
                              {can(user, "applications.delete") && (
                                <button
                                  onClick={() => deleteApp(app)}
                                  title="Delete application"
                                  className="btn btn-ghost btn-sm btn-danger"
                                >
                                  <Trash2 size={16} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-5 md:gap-6 p-5 md:p-6">
                  {filteredApps.map((app) => (
                    <article
                      key={app.id}
                      className="card card-bordered card-interactive card-padded"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-12 h-12 rounded-xl bg-brand-muted text-brand flex items-center justify-center">
                          {(() => {
                            const Icon = getApplicationIcon(app);
                            return <Icon size={23} />;
                          })()}
                        </div>
                        <span className={`badge ${app.is_active ? "badge-success" : "badge-neutral"}`}>
                          {app.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>

                      <h3 className="font-semibold text-lg mt-5">{app.name}</h3>
                      <p className="text-caption text-muted mt-1">{app.slug}</p>
                      <p className="text-sm text-secondary mt-3 min-h-10">
                        {app.description || "No description provided."}
                      </p>

                      <div className="flex items-center justify-between mt-5 pt-4 border-t border-border-subtle text-sm text-secondary">
                        <span>{app.category || "Other"}</span>
                        <span>{(app.departments || []).length} departments</span>
                      </div>

                      <div className="flex flex-wrap justify-end gap-2 mt-4 pt-4 border-t border-border-subtle">
                        {can(user, "applications.update") && can(user, "departments.read") && (
                          <button
                            onClick={() => openAssignment(app)}
                            title="Assign departments"
                            className="btn btn-ghost btn-sm"
                          >
                            <Users size={16} />
                          </button>
                        )}
                        {can(user, "applications.update") && (
                          <button
                            onClick={() => openEditModal(app)}
                            title="Edit application"
                            className="btn btn-ghost btn-sm"
                          >
                            <Pencil size={16} />
                          </button>
                        )}
                        {can(user, "applications.update") && (
                          <button
                            onClick={() => toggleStatus(app)}
                            title={app.is_active ? "Disable application" : "Enable application"}
                            className="btn btn-ghost btn-sm"
                          >
                            <Power size={16} />
                          </button>
                        )}
                        {can(user, "applications.delete") && (
                          <button
                            onClick={() => deleteApp(app)}
                            title="Delete application"
                            className="btn btn-ghost btn-sm btn-danger"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      {modal === "form" && (
        <div
          className="modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setModal("");
          }}
        >
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <div className="modal-header">
              <h3 id="modal-title" className="modal-title">
                {editingApp ? "Edit Application" : "Add Application"}
              </h3>
              <button
                onClick={() => !saving && setModal("")}
                className="modal-close"
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="field">
                  <label className="field-label">Application Name</label>
                  <input
                    required
                    name="name"
                    value={form.name}
                    onChange={updateField}
                    placeholder="e.g. Crypto"
                    className="field-input"
                  />
                </div>

                <div className="field">
                  <label className="field-label">Slug</label>
                  <input
                    required
                    name="slug"
                    value={form.slug}
                    onChange={updateField}
                    placeholder="e.g. crypto"
                    pattern="[a-z0-9]+(-[a-z0-9]+)*"
                    className="field-input"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="field">
                    <label className="field-label">Category</label>
                    <input
                      name="category"
                      value={form.category}
                      onChange={updateField}
                      className="field-input"
                      placeholder="e.g. Trading"
                    />
                  </div>

                  <div className="field">
                    <label className="field-label">Application Type</label>
                    <select
                      name="type"
                      value={form.type}
                      onChange={updateField}
                      className="field-select"
                    >
                      <option value="external">External</option>
                      <option value="internal">Internal</option>
                    </select>
                  </div>
                </div>

                {/* {form.type === "external" && ( */}
                <div className="field">
                  <label className="field-label">Application URL</label>
                  <input
                    type="url"
                    name="url"
                    value={form.url}
                    onChange={updateField}
                    placeholder="https://example.com"
                    className="field-input"
                  />
                </div>
                {/* )} */}

                <div className="field">
                  <label className="field-label flex items-center gap-2">
                    Icon name
                    <span className="text-brand">
                      <ApplicationIcon application={{ icon: form.icon }} size={18} />
                    </span>
                  </label>
                  <select
                    name="icon"
                    value={form.icon}
                    onChange={updateField}
                    className="field-select"
                  >
                    {applicationIconOptions.map((iconKey) => (
                      <option key={iconKey} value={iconKey}>
                        {iconKey}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label className="field-label">Description</label>
                  <textarea
                    name="description"
                    value={form.description}
                    onChange={updateField}
                    rows={3}
                    placeholder="What is this application used for?"
                    className="field-textarea"
                  />
                </div>

                <div className="field">
                  <label className="field-label">Sort order</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    name="sort_order"
                    value={form.sort_order}
                    onChange={updateField}
                    onKeyDown={(event) => {
                      if (["-", "+", "e", "E", ".", ","].includes(event.key)) event.preventDefault();
                    }}
                    onBlur={() =>
                      setForm((previous) => ({
                        ...previous,
                        sort_order: previous.sort_order === "" ? "0" : previous.sort_order,
                      }))
                    }
                    className="field-input"
                  />
                  {/* <p className="text-xs text-muted mt-1">
                    Whole number from 0 to {maxSortOrder}. Lower numbers appear first.
                  </p> */}
                </div>

                {/* <label className="field field-checkbox">
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={form.is_active}
                    onChange={updateField}
                    className="field-checkbox-input"
                  />
                  <span className="checkmark" aria-hidden="true" />
                  <span className="field-checkbox-label">Application is active</span>
                </label> */}

                <div className="modal-footer">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setModal("")}
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="btn btn-primary"
                  >
                    {saving ? "Saving..." : editingApp ? "Save Changes" : "Create Application"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {modal === "assign" && (
        <div
          className="modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setModal("");
          }}
        >
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="assign-modal-title">
            <div className="modal-header">
              <h3 id="assign-modal-title" className="modal-title">
                Assign Departments - {assigningApp?.name || ""}
              </h3>
              <button
                onClick={() => !saving && setModal("")}
                className="modal-close"
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>
            <div className="modal-body">
              <p className="text-sm text-secondary mb-5">
                Select which departments can access this application.
              </p>

              <div className="flex flex-wrap gap-3">
                {departments.length === 0 ? (
                  <p className="text-sm text-muted p-4 text-center">
                    No active departments were returned by the server.
                  </p>
                ) : (
                  departments.map((department) => {
                    const isSelected = selectedDepartments.includes(Number(department.id));
                    return (
                      <label
                        key={department.id}
                        className={`cursor-pointer px-4 py-2 rounded-full border text-sm transition-colors ${isSelected
                            ? "bg-brand text-white border-brand"
                            : "bg-bg-card hover:bg-bg-elevated border-border-default text-primary"
                          }`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleDepartment(department.id)}
                          className="hidden"
                        />
                        {department.name}
                      </label>
                    );
                  })
                )}
              </div>

              <div className="modal-footer">
                <button
                  disabled={saving}
                  onClick={() => setModal("")}
                  className="btn btn-secondary"
                >
                  Cancel
                </button>
                <button
                  disabled={saving}
                  onClick={saveAssignments}
                  className="btn btn-primary"
                >
                  {saving ? "Saving..." : "Save Assignments"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}