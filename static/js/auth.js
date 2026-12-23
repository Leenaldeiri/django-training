
// Login
async function loginUser(username, password) {
    const data = await apiRequest("auth/login/", {
        method: "POST",
        body: JSON.stringify({ username, password }),
    });

    sessionStorage.setItem("token", data.token);
    return data;
}

// Get current user
async function getCurrentUser() {
    return await apiRequest("auth/me/");
}

// Logout
async function logoutUser() {
    try {
        if (sessionStorage.getItem("token")) {
            await apiRequest("auth/logout/", {
                method: "POST",
            });
        }
    } finally {
        sessionStorage.removeItem("token");
    }
}

// Show login section
function showLogin() {
    const loginSection = document.getElementById("login-section");
    const dashboardSection = document.getElementById("dashboard-section");

    // If this is an app page without a login form,
    // redirect to the main dashboard login page.
    if (!loginSection && !dashboardSection) {
        window.location.href = "/app/";
        return;
    }

    if (loginSection) {
        loginSection.classList.remove("d-none");
    }

    if (dashboardSection) {
        dashboardSection.classList.add("d-none");
    }

    const sidebar = document.getElementById("sidebar");
    const topbar = document.querySelector(".app-topbar");

    if (sidebar) sidebar.classList.add("d-none");
    if (topbar) topbar.classList.add("d-none");
}

// Show dashboard or authenticated app page
function showDashboard(user) {
    const loginSection = document.getElementById("login-section");
    const dashboardSection = document.getElementById("dashboard-section");

    if (loginSection) {
        loginSection.classList.add("d-none");
    }

    if (dashboardSection) {
        dashboardSection.classList.remove("d-none");
    }

    const sidebar = document.getElementById("sidebar");
    const topbar = document.querySelector(".app-topbar");
    const username = document.getElementById("current-username");

    if (sidebar) {
        sidebar.classList.remove("d-none");
    }

    if (topbar) {
        topbar.classList.remove("d-none");
    }

    if (username && user) {
        username.textContent = user.username;
    }

    // Notify the dashboard that the user is authenticated
    document.dispatchEvent(new CustomEvent("userAuthenticated"));
}

// Handle authentication and layout
document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("login-form");
    const logoutButton = document.getElementById("logout-button");
    const loginError = document.getElementById("login-error");
    const loginButton = document.getElementById("login-button");
    const sidebarToggle = document.getElementById("sidebar-toggle");
    const sidebar = document.getElementById("sidebar");

    // Login form
    if (loginForm) {
        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            loginError.classList.add("d-none");
            loginButton.disabled = true;

            try {
                await loginUser(
                    document.getElementById("username").value,
                    document.getElementById("password").value
                );

                const user = await getCurrentUser();
                showDashboard(user);

            } catch (error) {
                loginError.textContent = error.message;
                loginError.classList.remove("d-none");

            } finally {
                loginButton.disabled = false;
            }
        });
    }

    // Logout
    if (logoutButton) {
        logoutButton.addEventListener("click", async () => {
            try {
                await logoutUser();
            } finally {
                showLogin();
            }
        });
    }

    // Toggle sidebar on mobile
    if (sidebarToggle && sidebar) {
        sidebarToggle.addEventListener("click", () => {
            sidebar.classList.toggle("open");
        });
    }

    // Close sidebar after selecting a link
    if (sidebar) {
        document.querySelectorAll(".sidebar-link").forEach((link) => {
            link.addEventListener("click", () => {
                sidebar.classList.remove("open");
            });
        });
    }

    // Restore session
    if (sessionStorage.getItem("token")) {
        getCurrentUser()
            .then(showDashboard)
            .catch(showLogin);

    } else if (loginForm) {
        showLogin();

    } else {
        showLogin();
    }
});

// Return to login when session expires
document.addEventListener("unauthorized", () => {
    sessionStorage.removeItem("token");
    showLogin();
});
