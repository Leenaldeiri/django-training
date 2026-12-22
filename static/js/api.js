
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

    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers,
        });

        let data = {};

        try {
            data = await response.json();
        } catch {
            data = {};
        }

        if (response.status === 401) {
            const isLoginRequest = endpoint === "auth/login/";

            if (!isLoginRequest) {
                sessionStorage.removeItem("token");

                document.dispatchEvent(
                    new CustomEvent("unauthorized")
                );
            }

            throw new Error(
                isLoginRequest
                    ? "Invalid username or password."
                    : "Session expired. Please login again."
            );
        }

        if (response.status === 429) {
            throw new Error("Too many attempts. Please try again later.");
        }

        if (!response.ok) {
            const errorMessage =
                data.detail ||
                data.message ||
                (typeof data === "object" ? JSON.stringify(data) : data) ||
                "Something went wrong. Please try again.";

            throw new Error(errorMessage);
        }

        return data;

    } catch (error) {
        console.error("API Error:", error);
        throw error;
    }
}
