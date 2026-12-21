const API_URL = import.meta.env.VITE_API_URL;

// console.log(API_URL)

async function request(endpoint, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}/api/staff${endpoint}`, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  } catch {
    throw new Error("Unable to connect to the server.");
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
    const error = new Error(
      data.message || "Something went wrong."
    );

    error.status = response.status;
    throw error;
  }

  return data;
}

const staffService = {
  getStaff() {
    return request("/");
  },

  createStaff(payload) {
    return request("/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateDepartment(id, department_id) {
    return request(`/${id}/department`, {
      method: "PATCH",
      body: JSON.stringify({ department_id }),
    });
  },

  updateStaff(id, payload) {
    return request(`/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  deleteStaff(id) {
    return request(`/${id}`, {
      method: "DELETE",
    });
  },

  // Active departments (id, name) for the employee form; needs staff create/update.
  getDepartmentOptions() {
    return request("/departments");
  },

  updateStatus(id, is_active) {
    return request(`/${id}/status`, {
      method: "PUT",
      body: JSON.stringify({ is_active }),
    });
  },

  updatePermissions(id, permissions) {
    return request(`/${id}/permissions`, {
      method: "PATCH",
      body: JSON.stringify({ permissions }),
    });
  },
};

export default staffService;