
const API_BASE_URL = "/api/";

async function apiRequest(endpoint, options = {}) {
    const token = sessionStorage.getItem("token");

    const headers = {
        ...options.headers,
    };

    if (token && endpoint !== "auth/login/") {
        headers["Authorization"] = `Token ${token}`;
    }

    const isFormData = options.body instanceof FormData;

    if (!isFormData && options.body) {
        headers["Content-Type"] = "application/json";
    }

    let response;

    // Send API request
    try {
        response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers,
        });
    } catch (error) {
        // Handle server connection errors without logging out
        const networkError = new Error(
            "Unable to connect to the server. Please check your connection and try again."
        );

        networkError.isNetworkError = true;

        console.error("Network Error:", error);
        throw networkError;
    }

    // Read response data
    let data = {};

    try {
        data = await response.json();
    } catch {
        data = {};
    }

    // Handle unauthorized requests
    if (response.status === 401) {
        const isLoginRequest = endpoint === "auth/login/";

        if (!isLoginRequest) {
            sessionStorage.removeItem("token");

            document.dispatchEvent(
                new CustomEvent("unauthorized")
            );
        }

        const error = new Error(
            isLoginRequest
                ? "Invalid username or password."
                : "Session expired. Please login again."
        );

        error.status = 401;
        error.data = data;

        throw error;
    }

    // Handle too many requests
    if (response.status === 429) {
        const error = new Error(
            "Too many attempts. Please try again later."
        );

        error.status = 429;
        error.data = data;

        throw error;
    }

    // Handle other API errors
    if (!response.ok) {
        const error = new Error(
            data.detail ||
            data.message ||
            JSON.stringify(data) ||
            "Something went wrong."
        );

        error.status = response.status;
        error.data = data;

        throw error;
    }

    return data;
}
