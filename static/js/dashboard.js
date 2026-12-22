
// Load dashboard statistics
async function loadDashboard() {
    try {
        const data = await apiRequest("dashboard/");

        console.log("Dashboard Data:", data);

        return data;

    } catch (error) {
        console.error("Failed to load dashboard:", error);
        throw error;
    }
}


// Start dashboard
async function initDashboard() {
    try {
        const data = await loadDashboard();

        console.log("Dashboard loaded successfully");

        return data;

    } catch (error) {
        console.error("Dashboard initialization failed:", error.message);
    }
}


// Run dashboard when the page loads
document.addEventListener("DOMContentLoaded", () => {
    initDashboard();
});
