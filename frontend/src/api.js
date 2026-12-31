
const API_BASE_URL = "/api/";

export async function apiRequest(endpoint, options = {}) {
  const token = sessionStorage.getItem("token");

  const headers = {
    Accept: "application/json",
    ...options.headers,
  };

  if (token) {
    headers.Authorization = `Token ${token}`;
  }

  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401) {
    if (endpoint !== "auth/login/") {
      sessionStorage.removeItem("token");
      window.dispatchEvent(new Event("unauthorized"));
    }

    const error = new Error(
      endpoint === "auth/login/"
        ? "Invalid username or password."
        : "Session expired. Please login again."
    );

    error.data = data;
    throw error;
  }

  if (response.status === 429) {
    const error = new Error("Too many requests. Please try again later.");
    error.data = data;
    throw error;
  }

  if (!response.ok) {
    const error = new Error(
      data.detail || data.error || "Something went wrong."
    );

    error.data = data;
    throw error;
  }

  return data;
}
