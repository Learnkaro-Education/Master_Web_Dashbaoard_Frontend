import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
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
  ChevronDown,
  List,
  LayoutGridCircles,
  LayoutGridCirclesIcon,
  LayoutGrid,
} from "lucide-react";

import { authService } from "../services/authService";
import applicationService from "../services/applicationService";
import departmentService from "../services/departmentService";
import staffService from "../services/staffService";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import NoAccess from "../components/NoAccess";
import { canManageStaff, can } from "../utils/permissions";

const emptyForm = {
  name: "",
  slug: "",
  is_active: true,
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

export default function DepartmentManagement() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [dashboards, setDashboards] = useState([]);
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
  const [editingDept, setEditingDept] = useState(null);
  const [form, setForm] = useState(emptyForm);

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

      const isSuperAdmin = canManageStaff(currentUser);
      const canReadDepartments = isSuperAdmin || can(currentUser, "departments.read");
      const canReadApps = isSuperAdmin || can(currentUser, "applications.read");

      const promises = [
        canReadApps
          ? applicationService.getAllApplications()
          : applicationService.getMyApplications(),
      ];

      if (canReadDepartments) {
        promises.push(departmentService.getDepartments());
        if (isSuperAdmin || can(currentUser, "staff.read")) {
          promises.push(staffService.getStaff());
        }
      }

      const results = await Promise.all(promises);
      const applicationsResponse = results[0];
      const departmentsResponse = results[1];
      const staffResponse = results[2];

      const applications = Array.isArray(applicationsResponse)
        ? applicationsResponse
        : applicationsResponse?.applications ||
        applicationsResponse?.data?.applications ||
        applicationsResponse?.data?.data?.applications ||
        (Array.isArray(applicationsResponse?.data) ? applicationsResponse.data : []);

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
        }));

      setDashboards(visibleApplications);

      if (!departmentsResponse) {
        return;
      }

      const departmentList = getList(departmentsResponse, "departments");
      const staffList = getList(staffResponse, "staff") || getList(staffResponse, "data");

      const departmentsWithStats = departmentList.map((dept) => ({
        ...dept,
        staff_count: staffList.filter((s) => s.department_id === dept.id).length,
        active_staff_count: staffList.filter((s) => s.department_id === dept.id && s.is_active).length,
      }));

      setDepartments(departmentsWithStats);
    } catch (err) {
      if (err?.status === 401) {
        navigate("/login", {
          replace: true,
          state: { message: "Your session has expired. Please log in again." },
        });
      } else {
        setError(err.message || "Unable to load departments.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredDepartments = useMemo(() => {
    const query = search.trim().toLowerCase();

    return departments.filter((dept) => {
      const matchesSearch =
        !query ||
        [dept.name].filter(Boolean).some((value) =>
          String(value).toLowerCase().includes(query)
        );

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && dept.is_active) ||
        (statusFilter === "inactive" && !dept.is_active);

      return matchesSearch && matchesStatus;
    });
  }, [departments, search, statusFilter]);

  const activeCount = departments.filter((d) => d.is_active).length;
  const inactiveCount = departments.length - activeCount;
  const totalStaff = departments.reduce((sum, d) => sum + (d.staff_count || 0), 0);

  function openAddModal() {
    setEditingDept(null);
    setForm(emptyForm);
    setError("");
    setModal("form");
  }

  function openEditModal(dept) {
    setEditingDept(dept);
    setForm({
      name: dept.name || "",
      slug: dept.slug || "",
      is_active: dept.is_active ?? true,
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
        name: form.name.trim(),
        slug: form.slug.trim().toLowerCase(),
        is_active: form.is_active,
      };

      if (!payload.name) {
        setError("Department name is required.");
        return;
      }

      if (!payload.slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(payload.slug)) {
        setError("Enter a valid slug using lowercase letters, numbers and hyphens.");
        return;
      }

      if (editingDept) {
        await departmentService.updateDepartment(editingDept.id, payload);
        setSuccess("Department updated successfully.");
      } else {
        await departmentService.createDepartment(payload);
        setSuccess("Department created successfully.");
      }

      setModal("");
      await loadData(true);
    } catch (err) {
      setError(err.message || "Unable to save department.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(dept) {
    try {
      setError("");
      setSuccess("");

      await departmentService.updateStatus(dept.id, !dept.is_active);
      setSuccess(
        dept.is_active
          ? "Department disabled successfully."
          : "Department enabled successfully."
      );

      await loadData(true);
    } catch (err) {
      setError(err.message || "Unable to update department status.");
    }
  }

  async function deleteDepartment(dept) {
    if ((dept.staff_count || 0) > 0) {
      const confirmed = window.confirm(
        `This department has ${dept.staff_count} employee(s). Deleting it will also remove their department assignment. Continue?`
      );
      if (!confirmed) return;
    } else {
      const confirmed = window.confirm(
        `Delete "${dept.name}"? This action cannot be undone.`
      );
      if (!confirmed) return;
    }

    try {
      setError("");
      setSuccess("");

      await departmentService.deleteDepartment(dept.id);
      setSuccess("Department deleted successfully.");
      await loadData(true);
    } catch (err) {
      setError(err.message || "Unable to delete department.");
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
            Loading department management...
          </p>
        </div>
      </div>
    );
  }

  if (!user) return null;
  const isSuperAdmin = canManageStaff(user);
  if (!isSuperAdmin && !can(user, "departments.read")) return <NoAccess />;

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
                  Department Management
                </h2>
                <p className="text-sm text-muted mt-2">
                  Organize employees into departments and manage structure.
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

                {can(user, "departments.create") && (
                <button
                  onClick={openAddModal}
                  className="btn btn-primary btn-sm"
                >
                  <Plus size={18} />
                  Add Department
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
                  <Building2 size={19} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Total Departments</p>
                  <p className="stat-value">{departments.length}</p>
                  <p className="stat-detail">All departments</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon stat-icon-success">
                  <Check size={19} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Active Departments</p>
                  <p className="stat-value">{activeCount}</p>
                  <p className="stat-detail">Currently enabled</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon stat-icon-warning">
                  <AlertCircle size={19} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Inactive Departments</p>
                  <p className="stat-value">{inactiveCount}</p>
                  <p className="stat-detail">Currently disabled</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon stat-icon-brand">
                  <Users size={19} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Total Employees</p>
                  <p className="stat-value">{totalStaff}</p>
                  <p className="stat-detail">Across all departments</p>
                </div>
              </div>
            </div>

            <div className="card card-bordered">
              <div className="card-header">
                <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 pb-4">
                  <div>
                    <h3 className="card-title">All Departments</h3>
                    <p className="text-caption text-muted mt-1">
                      {filteredDepartments.length} of {departments.length} departments
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="field field-with-icon w-full sm:w-64">
                      <Search size={17} className="field-icon" />
                      <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search departments..."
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
                  Updating department data...
                </div>
              )}

              {filteredDepartments.length === 0 ? (
                <div className="card-body empty-state">
                  <Building2 size={36} className="empty-state-icon" />
                  <h3 className="empty-state-title">No departments found</h3>
                  <p className="empty-state-description">
                    Try another search or add a new department.
                  </p>
                </div>
              ) : view === "table" ? (
                <div className="table-wrapper">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Department</th>
                        <th>Employees</th>
                        <th>Status</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredDepartments.map((dept) => (
                        <tr key={dept.id}>
                          <td>
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-brand-muted text-brand flex items-center justify-center">
                                <Building2 size={19} />
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-primary">{dept.name}</p>
                                <p className="text-caption text-muted mt-1">ID: {dept.id}</p>
                              </div>
                            </div>
                          </td>
                          <td className="text-secondary">
                            <div className="flex items-center gap-1">
                              <Users size={14} />
                              <span>{dept.staff_count || 0} employees</span>
                            </div>
                          </td>
                          <td>
                            <span className={`badge ${dept.is_active ? "badge-success" : "badge-neutral"}`}>
                              {dept.is_active ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="text-right">
                            <div className="flex flex-wrap justify-end gap-2">
                              {can(user, "departments.update") && (
                                <button
                                  onClick={() => openEditModal(dept)}
                                  title="Edit department"
                                  className="btn btn-ghost btn-sm"
                                >
                                  <Pencil size={16} />
                                </button>
                              )}
                              {can(user, "departments.update") && (
                                <button
                                  onClick={() => toggleStatus(dept)}
                                  title={dept.is_active ? "Disable department" : "Enable department"}
                                  className="btn btn-ghost btn-sm"
                                >
                                  <Power size={16} />
                                </button>
                              )}
                              {can(user, "departments.delete") && (
                                <button
                                  onClick={() => deleteDepartment(dept)}
                                  title="Delete department"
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
                  {filteredDepartments.map((dept) => (
                    <article
                      key={dept.id}
                      className="card card-bordered card-interactive card-padded"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-12 h-12 rounded-xl bg-brand-muted text-brand flex items-center justify-center">
                          <Building2 size={23} />
                        </div>
                        <span className={`badge ${dept.is_active ? "badge-success" : "badge-neutral"}`}>
                          {dept.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>

                      <h3 className="font-semibold text-lg mt-5">{dept.name}</h3>
                      <p className="text-caption text-muted mt-1">ID: {dept.id}</p>

                      <div className="mt-3 space-y-2 text-sm text-secondary">
                        <div className="flex items-center gap-2">
                          <Users size={14} />
                          <span>{dept.staff_count || 0} employees</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Check size={14} />
                          <span>{dept.active_staff_count || 0} active</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap justify-end gap-2 mt-4 pt-4 border-t border-border-subtle">
                        {can(user, "departments.update") && (
                          <button
                            onClick={() => openEditModal(dept)}
                            title="Edit department"
                            className="btn btn-ghost btn-sm"
                          >
                            <Pencil size={16} />
                          </button>
                        )}
                        {can(user, "departments.update") && (
                          <button
                            onClick={() => toggleStatus(dept)}
                            title={dept.is_active ? "Disable department" : "Enable department"}
                            className="btn btn-ghost btn-sm"
                          >
                            <Power size={16} />
                          </button>
                        )}
                        {can(user, "departments.delete") && (
                          <button
                            onClick={() => deleteDepartment(dept)}
                            title="Delete department"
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
                {editingDept ? "Edit Department" : "Add Department"}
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
                  <label className="field-label">Department Name</label>
                  <input
                    required
                    name="name"
                    value={form.name}
                    onChange={updateField}
                    placeholder="e.g. Engineering, Sales, Marketing"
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
                    placeholder="e.g. engineering, sales, marketing"
                    className="field-input"
                  />
                </div>

                <label className="field field-checkbox">
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={form.is_active}
                    onChange={updateField}
                    className="field-checkbox-input"
                  />
                  <span className="field-checkbox-label">Department is active</span>
                </label>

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
                    {saving ? "Saving..." : editingDept ? "Save Changes" : "Create Department"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}