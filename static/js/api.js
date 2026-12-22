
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

            const error = new Error(
                isLoginRequest
                    ? "Invalid username or password."
                    : "Session expired. Please login again."
            );

            error.status = 401;
            error.data = data;

            throw error;
        }

        if (response.status === 429) {
            const error = new Error(
                "Too many attempts. Please try again later."
            );

            error.status = 429;
            error.data = data;

            throw error;
        }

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

    } catch (error) {
        console.error("API Error:", error);
        throw error;
    }
}
