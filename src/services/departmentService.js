const API_URL = import.meta.env.VITE_API_URL;


async function request(endpoint, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}/api/departments${endpoint}`, {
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

const departmentService = {
  getDepartments() {
    return request("/");
  },

  getActiveDepartments() {
    return request("/active");
  },

  createDepartment(payload) {
    return request("/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateDepartment(id, payload) {
    return request(`/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  updateStatus(id, is_active) {
    return request(`/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ is_active }),
    });
  },

  deleteDepartment(id) {
    return request(`/${id}`, {
      method: "DELETE",
    });
  },
};

export default departmentService;