import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Users,
  Search,
  Plus,
  RefreshCw,
  Pencil,
  Trash2,
  Power,
  UserPlus,
  X,
  Check,
  AlertCircle,
  Building2,
  Mail,
  Phone,
  List,
  LayoutGrid,
  ChevronDown,
  Settings,
  Shield,
  Key,
  UserKey,
} from "lucide-react";

import { authService } from "../services/authService";
import staffService from "../services/staffService";
import applicationService from "../services/applicationService";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import NoAccess from "../components/NoAccess";
import {
  can,
  canManageStaff,
  getUserPermissions,
} from "../utils/permissions";
import { getApplicationIcon } from "../utils/applicationIcons";

const emptyForm = {
  full_name: "",
  mobile: "",
  email: "",
  department_id: "",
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

function getApplications(data) {
  const user = getUser(data);
  const list =
    data?.applications ||
    user?.applications ||
    data?.data?.applications ||
    [];

  return Array.isArray(list)
    ? list.filter((item) => item && item.is_active !== false)
    : [];
}

export default function StaffManagement() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [dashboards, setDashboards] = useState([]);
  const [staff, setStaff] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [logoutLoading, setLogoutLoading] = useState(false);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [view, setView] = useState("table");

  const [modal, setModal] = useState("");
  const [editingStaff, setEditingStaff] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [assigning, setAssigning] = useState(false);
  const [assignTarget, setAssignTarget] = useState(null);
  const [assignPermissions, setAssignPermissions] = useState({});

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

      const isSuperAdmin = currentUser?.role === "super_admin" || currentUser?.role === "superadmin";

      // For super admins, fetch all applications to populate sidebar dashboards
      const applicationsResponse = isSuperAdmin
        ? await applicationService.getAllApplications()
        : await applicationService.getMyApplications();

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

      if (!isSuperAdmin) {
        return;
      }

      const [staffResponse, departmentsResponse] = await Promise.all([
        staffService.getStaff(),
        applicationService.getDepartments(),
      ]);

      const staffList = getList(staffResponse, "staff");
      const departmentList = getList(departmentsResponse, "departments");

      setStaff(staffList);
      setDepartments(departmentList.filter(d => d.is_active !== false));
    } catch (err) {
      if (err?.status === 401) {
        navigate("/login", {
          replace: true,
          state: { message: "Your session has expired. Please log in again." },
        });
      } else {
        setError(err.message || "Unable to load staff.");
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredStaff = useMemo(() => {
    const query = search.trim().toLowerCase();

    return staff.filter((member) => {
      const matchesSearch =
        !query ||
        [member.full_name, member.mobile, member.email, member.department_name]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(query));

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && member.is_active) ||
        (statusFilter === "inactive" && !member.is_active);

      const matchesDepartment =
        departmentFilter === "all" ||
        String(member.department_id) === String(departmentFilter);

      return matchesSearch && matchesStatus && matchesDepartment;
    });
  }, [staff, search, statusFilter, departmentFilter]);

  const activeCount = staff.filter((s) => s.is_active).length;
  const inactiveCount = staff.length - activeCount;

  function openAddModal() {
    setEditingStaff(null);
    setForm({ ...emptyForm, department_id: departments[0]?.id || "" });
    setError("");
    setModal("form");
  }

  function openEditModal(member) {
    setEditingStaff(member);
    setForm({
      full_name: member.full_name || "",
      mobile: member.mobile || "",
      email: member.email || "",
      department_id: String(member.department_id || ""),
      is_active: member.is_active ?? true,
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
        full_name: form.full_name.trim(),
        mobile: form.mobile.trim(),
        email: form.email ? form.email.trim().toLowerCase() : "",
        department_id: Number(form.department_id),
        is_active: form.is_active,
      };

      if (!payload.full_name || !payload.mobile) {
        setError("Name and mobile number are required.");
        return;
      }

      if (!Number.isSafeInteger(payload.department_id) || payload.department_id <= 0) {
        setError("Please select a valid department.");
        return;
      }

      if (editingStaff) {
        await staffService.updateStaff(editingStaff.id, {
          full_name: payload.full_name,
          mobile: payload.mobile.replace(/\D/g, ""),
          email: payload.email ? payload.email.toLowerCase() : null,
          department_id: payload.department_id,
        });

        if (editingStaff.is_active !== payload.is_active) {
          await staffService.updateStatus(editingStaff.id, payload.is_active);
        }

        setSuccess("Employee updated successfully.");
      } else {
        await staffService.createStaff(payload);
        setSuccess("Employee created successfully.");
      }

      setModal("");
      await loadData(true);
    } catch (err) {
      setError(err.message || "Unable to save employee.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(member) {
    try {
      setError("");
      setSuccess("");

      await staffService.updateStatus(member.id, !member.is_active);
      setSuccess(
        member.is_active
          ? "Employee disabled successfully."
          : "Employee enabled successfully."
      );

      await loadData(true);
    } catch (err) {
      setError(err.message || "Unable to update employee status.");
    }
  }

  async function deleteStaff(member) {
    const confirmed = window.confirm(
      `Delete "${member.full_name}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await staffService.deleteStaff(member.id);
      setSuccess("Employee deleted successfully.");
      await loadData(true);
    } catch (err) {
      setError(err.message || "Unable to delete employee.");
    }
  }

  const RESOURCES = ["staff", "applications", "departments"];
  const ACTIONS = ["read", "create", "update", "delete", "manage"];

  // Initialize empty permission state
  function getInitialPermissions() {
    const perms = {};
    for (const resource of RESOURCES) {
      for (const action of ACTIONS) {
        perms[`${resource}.${action}`] = false;
      }
    }
    return perms;
  }

  // Apply a preset to the permission state
  function applyPreset(presetName) {
    const presets = {
      read_only: {
        create: false,
        read: true,
        update: false,
        delete: false,
        manage: false,
      },
      read_update: {
        create: false,
        read: true,
        update: true,
        delete: false,
        manage: true,
      },
      all_no_delete: {
        create: true,
        read: true,
        update: true,
        delete: false,
        manage: true,
      },
      all_with_delete: {
        create: true,
        read: true,
        update: true,
        delete: true,
        manage: true,
      },
    };

    const preset = presets[presetName];
    if (!preset) return getInitialPermissions();

    const perms = {};
    for (const resource of RESOURCES) {
      for (const action of ACTIONS) {
        perms[`${resource}.${action}`] = preset[action] || false;
      }
    }
    return perms;
  }

  async function handleAssignPermissions(event) {
    event.preventDefault();

    const staffId = assignTarget?.staffId;
    if (!Number.isSafeInteger(staffId) || staffId <= 0) {
      setError("Please select a staff member.");
      return;
    }

    // Collect permissions from checkbox state
    const permissions = {};
    for (const [key, value] of Object.entries(assignPermissions)) {
      if (value) permissions[key] = true;
    }

    if (Object.keys(permissions).length === 0) {
      setError("Please select at least one permission.");
      return;
    }

    try {
      setAssigning(true);
      setError("");
      setSuccess("");
      await staffService.updatePermissions(staffId, permissions);
      setSuccess("Employee permissions updated successfully.");
      setAssignTarget(null);
      setAssignPermissions(getInitialPermissions());
      await loadData(true);
    } catch (err) {
      setError(err.message || "Unable to update permissions.");
    } finally {
      setAssigning(false);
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
            Loading staff management...
          </p>
        </div>
      </div>
    );
  }

  if (!user) return null;
  if (!canManageStaff(user)) return <NoAccess />;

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
          <div className="max-w-[1500px] mx-auto p-5 md:p-8 xl:p-10 space-y-7">

            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-5">
              <div>
                <p className="text-caption text-brand">
                  {user?.role === "super_admin" || user?.role === "superadmin" ? "Dil Se Trader / Administration" : "Administration"}
                </p>
                <h2 className="text-h2 text-2xl md:text-3xl font-extrabold! mt-3">
                  Staff Management
                </h2>
                <p className="text-sm text-muted mt-2">
                  Manage employees, departments, and access permissions.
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

                <button
                  onClick={openAddModal}
                  className="btn btn-primary btn-sm"
                >
                  <UserPlus size={18} />
                  Add Employee
                </button>

  
                  <button
                    onClick={() => {
                      if (assignTarget) {
                        setAssignTarget(null);
                      } else {
                        setAssignTarget({ staffId: null });
                        setAssignPermissions(getInitialPermissions());
                      }
                    }}
                    className="btn btn-primary btn-sm"
                  >
                    {assignTarget ? "Cancel Assignment" : <><UserKey size={18} /> Assign Permissions</>}
                  </button>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="stat-card">
                <div className="stat-icon stat-icon-brand">
                  <Users size={19} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Total Employees</p>
                  <p className="stat-value">{staff.length}</p>
                  <p className="stat-detail">All registered staff</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon stat-icon-success">
                  <Power size={19} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Active Employees</p>
                  <p className="stat-value">{activeCount}</p>
                  <p className="stat-detail">Currently enabled</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon stat-icon-warning">
                  <AlertCircle size={19} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Inactive Employees</p>
                  <p className="stat-value">{inactiveCount}</p>
                  <p className="stat-detail">Currently disabled</p>
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-icon stat-icon-brand">
                  <Building2 size={19} />
                </div>
                <div className="stat-content">
                  <p className="stat-label">Departments</p>
                  <p className="stat-value">{departments.length}</p>
                  <p className="stat-detail">Available departments</p>
                </div>
              </div>
            </div>

            <div className="card card-bordered">
              <div className="card-header">
                <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 pb-4">
                  <div>
                    <h3 className="card-title">All Employees</h3>
                    <p className="text-caption text-muted mt-1">
                      {filteredStaff.length} of {staff.length} employees
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="field field-with-icon w-full sm:w-64">
                      <Search size={17} className="field-icon" />
                      <input
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search employees..."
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

                    <div className="field w-full sm:w-48">
                      <select
                        value={departmentFilter}
                        onChange={(event) => setDepartmentFilter(event.target.value)}
                        className="field-select"
                      >
                        <option value="all">All departments</option>
                        {departments.map((dept) => (
                          <option key={dept.id} value={dept.id}>
                            {dept.name}
                          </option>
                        ))}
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
                  Updating employee data...
                </div>
              )}

              {filteredStaff.length === 0 ? (
                <div className="card-body empty-state">
                  <Users size={36} className="empty-state-icon" />
                  <h3 className="empty-state-title">No employees found</h3>
                  <p className="empty-state-description">
                    Try another search or add a new employee.
                  </p>
                </div>
              ) : view === "table" ? (
                <div className="table-wrapper">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Employee</th>
                        <th>Contact</th>
                        <th>Department</th>
                        <th>Status</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStaff.map((member) => (
                        <tr key={member.id}>
                          <td>
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-color-brand/10 text-brand flex items-center justify-center">
                                <Users size={19} />
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-primary">{member.full_name}</p>
                                <p className="text-caption text-muted mt-1">ID: {member.id}</p>
                              </div>
                            </div>
                          </td>
                          <td className="text-secondary">
                            <div className="space-y-1">
                              {member.mobile && (
                                <div className="flex items-center gap-1 text-sm">
                                  <Phone size={12} />
                                  <span>{formatMobile(member.mobile)}</span>
                                </div>
                              )}
                              {member.email && (
                                <div className="flex items-center gap-1 text-sm">
                                  <Mail size={12} />
                                  <span>{member.email}</span>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="text-secondary">{member.department_name || "—"}</td>
                          <td>
                            <span className={`badge ${member.is_active ? "badge-success" : "badge-neutral"}`}>
                              {member.is_active ? "Active" : "Inactive"}
                            </span>
                            {member.permissions && (
                              <div className="flex flex-col sm:flex-row gap-1 mt-1 text-xs">
                                {Object.entries(member.permissions).map(([key, value]) => {
                                  if (value) {
                                    const [resource, action] = key.split(".");
                                    return (
                                      <span key={key} className={`badge badge-xs bg-gray-100 text-gray-700`}>
                                        {resource}.{action}
                                      </span>
                                    );
                                  }
                                })}
                              </div>
                            )}
                          </td>
                          <td className="text-right">
                            <div className="flex flex-wrap justify-end gap-2">
                              {can(user, "staff.update") && (
                                <button
                                  onClick={() => openEditModal(member)}
                                  title="Edit employee"
                                  className="btn btn-ghost btn-sm"
                                >
                                  <Pencil size={16} />
                                </button>
                              )}
                              {can(user, "staff.update") && (
                                <button
                                  onClick={() => toggleStatus(member)}
                                  title={member.is_active ? "Disable employee" : "Enable employee"}
                                  className="btn btn-ghost btn-sm"
                                >
                                  <Power size={16} />
                                </button>
                              )}
                              {can(user, "staff.delete") && (
                                <button
                                  onClick={() => deleteStaff(member)}
                                  title="Delete employee"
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
                  {filteredStaff.map((member) => (
                    <article
                      key={member.id}
                      className="card card-bordered card-interactive card-padded"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-12 h-12 rounded-xl bg-color-brand/10 text-brand flex items-center justify-center">
                          <Users size={23} />
                        </div>
                        <span className={`badge ${member.is_active ? "badge-success" : "badge-neutral"}`}>
                          {member.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>

                      <h3 className="font-semibold text-lg mt-5">{member.full_name}</h3>
                      <p className="text-caption text-muted mt-1">ID: {member.id}</p>

                      {member.permissions && (
                        <div className="flex flex-wrap gap-1 mt-2 mb-3">
                          {Object.entries(member.permissions).map(([key, value]) => {
                            if (value) {
                              const [resource, action] = key.split(".");
                              return (
                                <span
                                  key={key}
                                  className={`badge badge-xs bg-gray-100 text-gray-700`}
                                >
                                  {resource}.{action}
                                </span>
                              );
                            }
                          })}
                        </div>
                      )}

                      <div className="mt-3 space-y-2 text-sm text-secondary">
                        {member.mobile && (
                          <div className="flex items-center gap-2">
                            <Phone size={14} />
                            <span>{formatMobile(member.mobile)}</span>
                          </div>
                        )}
                        {member.email && (
                          <div className="flex items-center gap-2">
                            <Mail size={14} />
                            <span>{member.email}</span>
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <Building2 size={14} />
                          <span>{member.department_name || "—"}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap justify-end gap-2 mt-4 pt-4 border-t border-border-subtle">
                        {can(user, "staff.update") && (
                          <button
                            onClick={() => openEditModal(member)}
                            title="Edit employee"
                            className="btn btn-ghost btn-sm"
                          >
                            <Pencil size={16} />
                          </button>
                        )}
                        {can(user, "staff.update") && (
                          <button
                            onClick={() => toggleStatus(member)}
                            title={member.is_active ? "Disable employee" : "Enable employee"}
                            className="btn btn-ghost btn-sm"
                          >
                            <Power size={16} />
                          </button>
                        )}
                        {can(user, "staff.delete") && (
                          <button
                            onClick={() => deleteStaff(member)}
                            title="Delete employee"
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
                {editingStaff ? "Edit Employee" : "Add Employee"}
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
                  <label className="field-label">Full Name</label>
                  <input
                    required
                    name="full_name"
                    value={form.full_name}
                    onChange={updateField}
                    placeholder="e.g. John Doe"
                    className="field-input"
                  />
                </div>

                <div className="field">
                  <label className="field-label">Mobile Number</label>
                  <input
                    required
                    name="mobile"
                    type="tel"
                    value={form.mobile}
                    onChange={updateField}
                    placeholder="e.g. 9876543210"
                    className="field-input"
                  />
                </div>

                <div className="field">
                  <label className="field-label">Email (Optional)</label>
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={updateField}
                    placeholder="e.g. john@example.com"
                    className="field-input"
                  />
                </div>

                <div className="field">
                  <label className="field-label">Department</label>
                  <select
                    required
                    name="department_id"
                    value={form.department_id}
                    onChange={updateField}
                    className="field-select"
                  >
                    <option value="">Select department</option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="field field-checkbox">
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={form.is_active}
                    onChange={updateField}
                    className="field-checkbox-input"
                  />
                  <span className="field-checkbox-label">Employee is active</span>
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
                    {saving ? "Saving..." : editingStaff ? "Save Changes" : "Create Employee"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {assignTarget && (
        <div
          className="modal-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setAssignTarget(null);
          }}
        >
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" style={{ maxWidth: "640px" }}>
            <div className="modal-header">
              <h3 id="modal-title" className="modal-title">
                Assign Permissions to Staff
              </h3>
              <button
                onClick={() => setAssignTarget(null)}
                className="modal-close"
                aria-label="Close modal"
              >
                <X size={19} />
              </button>
            </div>
            <div className="modal-body">
              <form
                onSubmit={handleAssignPermissions}
                className="space-y-4"
                noValidate
              >
                <div className="field">
                  <label className="field-label">Select Staff Member</label>
                  <select
                    name="staffId"
                    className="field-select"
                    value={assignTarget.staffId || ""}
                    onChange={(e) => {
                      setAssignTarget((prev) => ({ ...prev, staffId: Number(e.target.value) || null }));
                    }}
                  >
                    <option value="">-- Select a staff member --</option>
                    {staff.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.full_name} (ID: {member.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-3 p-3 bg-gray-50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-primary">Permission Presets</h4>
                    <select
                      className="field-select w-auto"
                      onChange={(e) => {
                        const preset = e.target.value;
                        if (preset) {
                          setAssignPermissions(applyPreset(preset));
                        }
                        e.target.value = "";
                      }}
                    >
                      <option value="" disabled selected>-- Apply a preset --</option>
                      <option value="read_only">Read-only</option>
                      <option value="read_update">Read + Update</option>
                      <option value="all_no_delete">All CRUD (no delete)</option>
                      <option value="all_with_delete">All CRUD (with delete)</option>
                    </select>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-muted border-b border-border-subtle">
                          <th className="pb-2 pr-4 font-medium w-40">Resource</th>
                          {ACTIONS.map((action) => (
                            <th key={action} className="pb-2 px-3 font-medium text-center capitalize">
                              {action}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {RESOURCES.map((resource) => (
                          <tr key={resource} className="border-b border-border-subtle last:border-0">
                            <td className="py-3 pr-4 font-medium capitalize">{resource}</td>
                            {ACTIONS.map((action) => {
                              const key = `${resource}.${action}`;
                              return (
                                <td key={key} className="py-2 px-3 text-center">
                                  <input
                                    type="checkbox"
                                    checked={assignPermissions[key] || false}
                                    onChange={(e) => {
                                      setAssignPermissions((prev) => ({
                                        ...prev,
                                        [key]: e.target.checked,
                                      }));
                                    }}
                                    className="checkbox checkbox-primary"
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="modal-footer">
                  <button
                    type="button"
                    disabled={assigning}
                    onClick={() => setAssignTarget(null)}
                    className="btn btn-secondary"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={assigning}
                    className="btn btn-primary"
                  >
                    {assigning ? "Updating..." : "Update Permissions"}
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

function formatMobile(mobile) {
  const cleaned = String(mobile).replace(/\D/g, "");
  if (cleaned.length === 12 && cleaned.startsWith("91")) {
    return `+91 ${cleaned.slice(2, 7)} ${cleaned.slice(7)}`;
  }
  if (cleaned.length === 10) {
    return `${cleaned.slice(0, 5)} ${cleaned.slice(5)}`;
  }
  return mobile;
}