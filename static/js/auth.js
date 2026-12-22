// Login
async function loginUser(username, password) {
    const data = await apiRequest("auth/login/", {
        method: "POST",
        body: JSON.stringify({
            username: username,
            password: password,
        }),
    });

    sessionStorage.setItem// Login
async function loginUser(username, password) {
    try {
        const data = await apiRequest("auth/login/", {
            method: "POST",
            body: JSON.stringify({
                username,
                password,
            }),
        });

        sessionStorage.setItem("token", data.token);

        return data;

    } catch (error) {
        throw error;
    }
}


// Get current user
async function getCurrentUser() {
    const user = await apiRequest("auth/me/");
    return user;
}


// Check if user is logged in
function isLoggedIn() {
    return Boolean(sessionStorage.getItem("token"));
}


// Logout
async function logoutUser() {
    try {
        if (isLoggedIn()) {
            await apiRequest("auth/logout/", {
                method: "POST",
            });
        }
    } finally {
        sessionStorage.removeItem("token");
    }
}("token", data.token);

    return data;
}


// Get current user
async function getCurrentUser() {
    return await apiRequest("auth/me/");
}


// Logout
async function logoutUser() {
    try {
        await apiRequest("auth/logout/", {
            method: "POST",
        });
    } finally {
        sessionStorage.removeItem("token");
    }
}