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
} from "lucide-react";

import { authService } from "../services/authService";
import staffService from "../services/staffService";
import applicationService from "../services/applicationService";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import NoAccess from "../components/NoAccess";
import { canManageStaff } from "../utils/permissions";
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

      const isSuperAdmin = canManageStaff(currentUser);

      if (!isSuperAdmin) {
        return;
      }

      const [staffResponse, departmentsResponse, applicationsResponse] = await Promise.all([
        staffService.getStaff(),
        applicationService.getDepartments(),
        applicationService.getAllApplications(),
      ]);

      const staffList = getList(staffResponse, "staff");
      const departmentList = getList(departmentsResponse, "departments");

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

      setStaff(staffList);
      setDepartments(departmentList.filter(d => d.is_active !== false));
      setDashboards(visibleApplications);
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
      setError(err.message || "Unable to deactivate employee.");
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
            Loading staff management...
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
                  Staff Management
                </h2>
                <p className="text-sm text-slate-400 mt-2">
                  Manage employees, departments, and access permissions.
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
                  <UserPlus size={18} />
                  Add Employee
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
                icon={Users}
                label="Total Employees"
                value={staff.length}
                detail="All registered staff"
              />
              <StatCard
                icon={Power}
                label="Active Employees"
                value={activeCount}
                detail="Currently enabled"
                accent="text-emerald-400"
              />
              <StatCard
                icon={AlertCircle}
                label="Inactive Employees"
                value={inactiveCount}
                detail="Currently disabled"
                accent="text-amber-400"
              />
              <StatCard
                icon={Building2}
                label="Departments"
                value={departments.length}
                detail="Available departments"
                accent="text-blue-400"
              />
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#151c30] overflow-hidden">
              <div className="p-5 md:p-6 border-b border-white/[0.08]">
                <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
                  <div>
                    <h3 className="font-semibold text-lg">All Employees</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {filteredStaff.length} of {staff.length} employees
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
                        placeholder="Search employees..."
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

                    <div className="relative">
                      <select
                        value={departmentFilter}
                        onChange={(event) => setDepartmentFilter(event.target.value)}
                        className="appearance-none rounded-xl bg-[#0b1020] border border-white/10 pl-4 pr-12 py-3 text-sm text-slate-300 outline-none focus:border-blue-500 cursor-pointer"
                      >
                        <option value="all">All departments</option>
                        {departments.map((dept) => (
                          <option key={dept.id} value={dept.id}>
                            {dept.name}
                          </option>
                        ))}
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
                  Updating employee data...
                </div>
              )}

              {filteredStaff.length === 0 ? (
                <div className="p-12 text-center">
                  <Users size={36} className="mx-auto text-slate-600" />
                  <h3 className="font-semibold mt-4">No employees found</h3>
                  <p className="text-sm text-slate-500 mt-2">
                    Try another search or add a new employee.
                  </p>
                </div>
              ) : view === "table" ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] text-left text-sm">
                    <thead className="bg-[#1c253b] text-[10px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-6 py-4">Employee</th>
                        <th className="px-5 py-4">Contact</th>
                        <th className="px-5 py-4">Department</th>
                        <th className="px-5 py-4">Status</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {filteredStaff.map((member) => (
                        <tr key={member.id} className="hover:bg-white/[0.025]">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
                                <Users size={19} />
                              </div>
                              <div className="min-w-0">
                                <p className="font-semibold text-white">{member.full_name}</p>
                                <p className="text-xs text-slate-500 mt-1">ID: {member.id}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-4 text-slate-300">
                            <div className="space-y-1">
                              {member.mobile && (
                                <div className="flex items-center gap-1 text-xs">
                                  <Phone size={12} />
                                  <span>{formatMobile(member.mobile)}</span>
                                </div>
                              )}
                              {member.email && (
                                <div className="flex items-center gap-1 text-xs">
                                  <Mail size={12} />
                                  <span>{member.email}</span>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-5 py-4 text-slate-300">{member.department_name || "—"}</td>
                          <td className="px-5 py-4">
                            <StatusPill active={member.is_active} />
                          </td>
                          <td className="px-6 py-4">
                            <StaffActionButtons
                              member={member}
                              onEdit={openEditModal}
                              onToggle={toggleStatus}
                              onDelete={deleteStaff}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-5 md:p-6 grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
                  {filteredStaff.map((member) => (
                    <article
                      key={member.id}
                      className="rounded-2xl border border-white/[0.08] bg-[#1c253b] p-5 hover:border-blue-500/40 transition"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
                          <Users size={23} />
                        </div>
                        <StatusPill active={member.is_active} />
                      </div>

                      <h3 className="font-semibold text-lg mt-5">{member.full_name}</h3>
                      <p className="text-xs text-slate-500 mt-1">ID: {member.id}</p>

                      <div className="mt-3 space-y-2 text-sm text-slate-400">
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

                      <StaffActionButtons
                        member={member}
                        onEdit={openEditModal}
                        onToggle={toggleStatus}
                        onDelete={deleteStaff}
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
          title={editingStaff ? "Edit Employee" : "Add Employee"}
          onClose={() => !saving && setModal("")}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Full Name">
              <input
                required
                name="full_name"
                value={form.full_name}
                onChange={updateField}
                placeholder="e.g. John Doe"
                className="modal-input"
              />
            </Field>

            <Field label="Mobile Number">
              <input
                required
                name="mobile"
                type="tel"
                value={form.mobile}
                onChange={updateField}
                placeholder="e.g. 9876543210"
                className="modal-input"
              />
            </Field>

            <Field label="Email (Optional)">
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={updateField}
                placeholder="e.g. john@example.com"
                className="modal-input"
              />
            </Field>

            <Field label="Department">
              <select
                required
                name="department_id"
                value={form.department_id}
                onChange={updateField}
                className="modal-input"
              >
                <option value="">Select department</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </Field>

            <label className="flex items-center gap-3 text-sm text-slate-300">
              <input
                type="checkbox"
                name="is_active"
                checked={form.is_active}
                onChange={updateField}
                className="accent-blue-500 w-4 h-4"
              />
              Employee is active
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
                {saving ? "Saving..." : editingStaff ? "Save Changes" : "Create Employee"}
              </button>
            </div>
          </form>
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

function StaffActionButtons({ member, onEdit, onToggle, onDelete }) {
  return (
    <div className="flex flex-wrap justify-end gap-2 mt-3">
      <button
        onClick={() => onEdit(member)}
        title="Edit employee"
        className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-blue-400 hover:border-blue-500/40"
      >
        <Pencil size={16} />
      </button>
      <button
        onClick={() => onToggle(member)}
        title={member.is_active ? "Disable employee" : "Enable employee"}
        className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-amber-400 hover:border-amber-500/40"
      >
        <Power size={16} />
      </button>
      <button
        onClick={() => onDelete(member)}
        title="Delete employee"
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