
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
    document.getElementById("login-section").classList.remove("d-none");
    document.getElementById("dashboard-section").classList.add("d-none");
}


// Show dashboard section
function showDashboard(user) {
    document.getElementById("login-section").classList.add("d-none");
    document.getElementById("dashboard-section").classList.remove("d-none");

    document.getElementById("current-username").textContent = user.username;
}


// Handle login form
document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("login-form");
    const logoutButton = document.getElementById("logout-button");
    const loginError = document.getElementById("login-error");
    const loginButton = document.getElementById("login-button");

    if (!loginForm) return;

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

    logoutButton.addEventListener("click", async () => {
        try {
            await logoutUser();
        } finally {
            showLogin();
        }
    });

    // Restore session if token exists
    if (sessionStorage.getItem("token")) {
        getCurrentUser()
            .then(showDashboard)
            .catch(showLogin);
    } else {
        showLogin();
    }
});


// Return to login when session expires
document.addEventListener("unauthorized", () => {
    sessionStorage.removeItem("token");
    showLogin();
});
