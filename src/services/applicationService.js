const API_URL = import.meta.env.VITE_API_URL;

// const API_URL = (
//   (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
//     ? ""
//     : (import.meta.env.VITE_API_URL || "")
// ).replace(/\/$/, "");

async function request(endpoint, options = {}) {
  const cleanEndpoint = endpoint.replace(/^\/+/, "");

  let response;
  try {
    response = await fetch(`${API_URL}/api/apps/${cleanEndpoint}`, {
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

const applicationService = {
  // Applications assigned to the logged-in employee.
  getMyApplications() {
    return request("/my");
  },

  // Admin catalog.
  getAllApplications() {
    return request("/");
  },

  getDepartments() {
    return request("/departments");
  },

  createApplication(payload) {
    return request("/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateApplication(id, payload) {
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

  deleteApplication(id) {
    return request(`/${id}`, {
      method: "DELETE",
    });
  },

  assignDepartments(id, department_ids) {
    return request(`/${id}/departments`, {
      method: "PUT",
      body: JSON.stringify({ department_ids }),
    });
  },
};

export default applicationService;