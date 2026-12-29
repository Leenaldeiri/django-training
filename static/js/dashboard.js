
// Store chart instances to prevent duplicate charts
let groupsChart = null;
let passportsChart = null;
let nationalityChart = null;


// Load dashboard statistics from the API
async function loadDashboard() {
    return await apiRequest("dashboard/");
}


// Update the six statistics cards
function updateDashboardCards(data) {
    document.getElementById("total-groups").textContent =
        data.total_groups ?? 0;

    document.getElementById("active-groups").textContent =
        data.active_groups ?? 0;

    document.getElementById("total-mutamers").textContent =
        data.total_mutamers ?? 0;

    document.getElementById("missing-passports").textContent =
        data.missing_passports ?? 0;

    document.getElementById("expiring-passports").textContent =
        data.expiring_passports ?? 0;

    document.getElementById("expired-passports").textContent =
        data.expired_passports ?? 0;
}


// Render groups by status chart
function renderGroupsChart(data) {
    const canvas = document.getElementById("groups-status-chart");

    if (!canvas || typeof Chart === "undefined") return;

    if (groupsChart) {
        groupsChart.destroy();
    }

    const statusData = data.groups_by_status || {};

    groupsChart = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: ["Draft", "Active", "Completed"],
            datasets: [{
                data: [
                    statusData.draft ?? 0,
                    statusData.active ?? 0,
                    statusData.completed ?? 0
                ],
                backgroundColor: [
                    "#ffc107",
                    "#198754",
                    "#0d6efd"
                ],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: "bottom"
                }
            }
        }
    });
}


// Render uploaded vs missing passports chart
function renderPassportsChart(data) {
    const canvas = document.getElementById("passport-status-chart");

    if (!canvas || typeof Chart === "undefined") return;

    if (passportsChart) {
        passportsChart.destroy();
    }

    passportsChart = new Chart(canvas, {
        type: "pie",
        data: {
            labels: ["Uploaded", "Missing"],
            datasets: [{
                data: [
                    data.uploaded_passports ?? 0,
                    data.missing_passports ?? 0
                ],
                backgroundColor: [
                    "#198754",
                    "#dc3545"
                ],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: "bottom"
                }
            }
        }
    });
}


// Render mutamers by nationality chart
function renderNationalityChart(data) {
    const canvas = document.getElementById("nationality-chart");

    if (!canvas || typeof Chart === "undefined") return;

    if (nationalityChart) {
        nationalityChart.destroy();
    }

    const nationalityData = data.mutamers_by_nationality || [];

    nationalityChart = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: nationalityData.map(item => item.name),
            datasets: [{
                data: nationalityData.map(item => item.count),
                backgroundColor: [
                    "#0d6efd",
                    "#198754",
                    "#ffc107",
                    "#dc3545",
                    "#6f42c1",
                    "#6c757d"
                ],
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: "bottom"
                }
            }
        }
    });
}


// Render groups that need attention
function renderAttentionGroups(groups) {
    const loading = document.getElementById("attention-loading");
    const empty = document.getElementById("attention-empty");
    const error = document.getElementById("attention-error");
    const tableBody = document.getElementById("attention-groups-body");

    if (!loading || !empty || !error || !tableBody) return;

    loading.classList.add("d-none");
    empty.classList.add("d-none");
    error.classList.add("d-none");

    tableBody.innerHTML = "";

    if (!groups || groups.length === 0) {
        empty.classList.remove("d-none");
        return;
    }

    groups.forEach(group => {
        const row = document.createElement("tr");

        // Group name
        const nameCell = document.createElement("td");
        nameCell.textContent = group.name || "-";

        // Departure date
        const dateCell = document.createElement("td");
        dateCell.textContent = group.departure_date || "-";

        // Missing passports count
        const missingCell = document.createElement("td");
        const missingBadge = document.createElement("span");

        missingBadge.className = "badge bg-danger";
        missingBadge.textContent = group.missing_passports_count ?? 0;

        missingCell.appendChild(missingBadge);

        // Passport expiry issues count
        const expiryCell = document.createElement("td");
        const expiryBadge = document.createElement("span");

        expiryBadge.className = "badge bg-warning text-dark";
        expiryBadge.textContent = group.expiry_issue_count ?? 0;

        expiryCell.appendChild(expiryBadge);

        // Names of mutamers whose passports do not meet
        // the six-month validity requirement
        const mutamersCell = document.createElement("td");

        const expiryMutamers = group.expiry_issue_mutamers || [];

        if (expiryMutamers.length > 0) {
            const names = expiryMutamers
                .map(mutamer => mutamer.full_name)
                .filter(Boolean);

            mutamersCell.textContent = names.length > 0
                ? names.join(", ")
                : "-";
        } else {
            mutamersCell.textContent = "-";
        }

        row.appendChild(nameCell);
        row.appendChild(dateCell);
        row.appendChild(missingCell);
        row.appendChild(expiryCell);
        row.appendChild(mutamersCell);

        tableBody.appendChild(row);
    });
}


// Initialize dashboard
async function initDashboard() {
    try {
        const data = await loadDashboard();

        updateDashboardCards(data);
        renderGroupsChart(data);
        renderPassportsChart(data);
        renderNationalityChart(data);
        renderAttentionGroups(data.attention_groups);

    } catch (error) {
        console.error("Dashboard initialization failed:", error);

        const loading = document.getElementById("attention-loading");
        const errorElement = document.getElementById("attention-error");

        if (loading && errorElement) {
            loading.classList.add("d-none");
            errorElement.textContent =
                "Failed to load dashboard data: " + error.message;
            errorElement.classList.remove("d-none");
        }
    }
}


// Run dashboard after successful authentication
document.addEventListener("userAuthenticated", () => {
    initDashboard();
});


// Mobile sidebar toggle
document.addEventListener("DOMContentLoaded", function () {

    const sidebar = document.getElementById("sidebar");
    const toggleButton = document.getElementById("sidebar-toggle");
    const overlay = document.getElementById("sidebar-overlay");

    if (!sidebar || !toggleButton || !overlay) return;

    function openSidebar() {
        sidebar.classList.add("active");
        overlay.classList.add("active");
        toggleButton.setAttribute("aria-expanded", "true");
    }

    function closeSidebar() {
        sidebar.classList.remove("active");
        overlay.classList.remove("active");
        toggleButton.setAttribute("aria-expanded", "false");
    }

    toggleButton.addEventListener("click", function () {
        if (sidebar.classList.contains("active")) {
            closeSidebar();
        } else {
            openSidebar();
        }
    });

    overlay.addEventListener("click", closeSidebar);

    sidebar.querySelectorAll("a").forEach(link => {
        link.addEventListener("click", closeSidebar);
    });

    window.addEventListener("resize", function () {
        if (window.innerWidth > 768) {
            closeSidebar();
        }
    });
});
