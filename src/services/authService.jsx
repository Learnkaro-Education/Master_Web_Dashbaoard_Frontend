const API_URL = import.meta.env.VITE_API_URL;

// const API_URL = (
// //   (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
// //     ? ""
// //     : (import.meta.env.VITE_API_URL || "")
// // ).replace(/\/$/, "");

async function request(endpoint, options = {}) {
  let response;

  try {
    response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });
  } catch {
    const error = new Error("Unable to connect to the server.");
    error.status = 0;
    throw error;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok || data.success === false) {
    const error = new Error(
      data.message || "Something went wrong."
    );

    error.status = response.status;
    error.data = data;

    throw error;
  }

  return data;
}

export const authService = {
  sendOTP(mobile) {
    return request("/api/auth/send-otp", {
      method: "POST",
      body: JSON.stringify({ mobile }),
    });
  },

  verifyOTP(mobile, otp) {
    return request("/api/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ mobile, otp }),
    });
  },

  getMe() {
    return request("/api/auth/me");
  },

  logout() {
    return request("/api/auth/logout", {
      method: "POST",
    });
  },
};
