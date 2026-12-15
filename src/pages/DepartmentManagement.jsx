import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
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
  LayoutGrid,
  List,
  Building2,
  Building,
  ChevronDown,
} from "lucide-react";

import { authService } from "../services/authService";
import departmentService from "../services/departmentService";
import applicationService from "../services/applicationService";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import NoAccess from "../components/NoAccess";
import { canManageStaff } from "../utils/permissions";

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
  const [editingDepartment, setEditingDepartment] = useState(null);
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

      const [departmentsResponse, applicationsResponse] = await Promise.all([
        departmentService.getDepartments(),
        applicationService.getAllApplications(),
      ]);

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

      setDepartments(departmentList);
      setDashboards(visibleApplications);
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
        [dept.name, dept.slug].filter(Boolean).some((value) =>
          String(value).toLowerCase().includes(query)
        );

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "active" && dept.is_active) ||
        (statusFilter === "inactive" && !dept.is_active);

      return matchesSearch && matchesStatus;
    });
  }, [departments, search, statusFilter]);

  const activeCount = departments.filter((dept) => dept.is_active).length;
  const inactiveCount = departments.length - activeCount;

  function openAddModal() {
    setEditingDepartment(null);
    setForm(emptyForm);
    setError("");
    setModal("form");
  }

  function openEditModal(dept) {
    setEditingDepartment(dept);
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
        ...form,
        name: form.name.trim(),
        slug: form.slug.trim().toLowerCase(),
      };

      if (editingDepartment) {
        await departmentService.updateDepartment(editingDepartment.id, payload);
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
    const confirmed = window.confirm(
      `Delete "${dept.name}"? This action cannot be undone.`
    );

    if (!confirmed) return;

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
      <div className="h-screen bg-[#0b1020] flex items-center justify-center text-white">
        <div className="text-center">
          <RefreshCw size={30} className="mx-auto animate-spin text-blue-500" />
          <p className="mt-4 text-sm text-slate-400">
            Loading department management...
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
                  Department Management
                </h2>
                <p className="text-sm text-slate-400 mt-2">
                  Manage departments and control their status from one place.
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
                  Add Department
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
                icon={Building2}
                label="Total Departments"
                value={departments.length}
                detail="Departments in system"
              />
              <StatCard
                icon={Power}
                label="Active Departments"
                value={activeCount}
                detail="Available departments"
                accent="text-emerald-400"
              />
              <StatCard
                icon={AlertCircle}
                label="Inactive Departments"
                value={inactiveCount}
                detail="Currently disabled"
                accent="text-amber-400"
              />
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#151c30] overflow-hidden">
              <div className="p-5 md:p-6 border-b border-white/[0.08]">
                <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
                  <div>
                    <h3 className="font-semibold text-lg">All Departments</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      {filteredDepartments.length} of {departments.length} departments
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
                        placeholder="Search departments..."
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
                  Updating department data...
                </div>
              )}

              {filteredDepartments.length === 0 ? (
                <div className="p-12 text-center">
                  <Users size={36} className="mx-auto text-slate-600" />
                  <h3 className="font-semibold mt-4">No departments found</h3>
                  <p className="text-sm text-slate-500 mt-2">
                    Try another search or add a new department.
                  </p>
                </div>
              ) : view === "table" ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-sm">
                    <thead className="bg-[#1c253b] text-[10px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-6 py-4">Department</th>
                        <th className="px-5 py-4">Slug</th>
                        <th className="px-5 py-4">Status</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {filteredDepartments.map((dept) => (
                        <tr key={dept.id} className="hover:bg-white/[0.025]">
                          <td className="px-6 py-4">
                            <p className="font-semibold text-white">{dept.name}</p>
                          </td>
                          <td className="px-5 py-4 text-slate-300">{dept.slug}</td>
                          <td className="px-5 py-4">
                            <StatusPill active={dept.is_active} />
                          </td>
                          <td className="px-6 py-4">
                            <ActionButtons
                              dept={dept}
                              onEdit={openEditModal}
                              onToggle={toggleStatus}
                              onDelete={deleteDepartment}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-5 md:p-6 grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-4">
                  {filteredDepartments.map((dept) => (
                    <article
                      key={dept.id}
                      className="rounded-2xl border border-white/[0.08] bg-[#1c253b] p-5 hover:border-blue-500/40 transition"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-12 h-12 rounded-xl bg-blue-500/10 text-blue-400 flex items-center justify-center">
                          <Users size={23} />
                        </div>
                        <StatusPill active={dept.is_active} />
                      </div>

                      <h3 className="font-semibold text-lg mt-5">{dept.name}</h3>
                      <p className="text-xs text-slate-500 mt-1">{dept.slug}</p>

                      <ActionButtons
                        dept={dept}
                        onEdit={openEditModal}
                        onToggle={toggleStatus}
                        onDelete={deleteDepartment}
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
          title={editingDepartment ? "Edit Department" : "Add Department"}
          onClose={() => !saving && setModal("")}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Department Name">
              <input
                required
                name="name"
                value={form.name}
                onChange={updateField}
                placeholder="e.g. Human Resources"
                className="modal-input"
              />
            </Field>

            <Field label="Slug">
              <input
                required
                name="slug"
                value={form.slug}
                onChange={updateField}
                placeholder="e.g. human-resources"
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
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
              Department is active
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
                {saving ? "Saving..." : editingDepartment ? "Save Changes" : "Create Department"}
              </button>
            </div>          </form>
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

function ActionButtons({ dept, onEdit, onToggle, onDelete }) {
  return (
    <div className="flex flex-wrap justify-end gap-2 mt-3">
      <button
        onClick={() => onEdit(dept)}
        title="Edit department"
        className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-blue-400 hover:border-blue-500/40"
      >
        <Pencil size={16} />
      </button>
      <button
        onClick={() => onToggle(dept)}
        title={dept.is_active ? "Disable department" : "Enable department"}
        className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-amber-400 hover:border-amber-500/40"
      >
        <Power size={16} />
      </button>
      <button
        onClick={() => onDelete(dept)}
        title="Delete department"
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