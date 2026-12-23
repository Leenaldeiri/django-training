
// ==============================
// Groups API Functions
// ==============================

async function getGroups(filters = {}) {
    const params = new URLSearchParams();

    if (filters.search) {
        params.append("search", filters.search);
    }

    if (filters.status) {
        params.append("status", filters.status);
    }

    const query = params.toString();
    return await apiRequest(`groups/${query ? `?${query}` : ""}`);
}

async function getGroup(groupId) {
    return await apiRequest(`groups/${groupId}/`);
}

async function createGroup(groupData) {
    return await apiRequest("groups/", {
        method: "POST",
        body: JSON.stringify(groupData),
    });
}

async function updateGroup(groupId, groupData) {
    return await apiRequest(`groups/${groupId}/`, {
        method: "PUT",
        body: JSON.stringify(groupData),
    });
}

async function deleteGroup(groupId) {
    return await apiRequest(`groups/${groupId}/`, {
        method: "DELETE",
    });
}


// ==============================
// Page Elements
// ==============================

let groupModal = null;
let editingGroupId = null;


// ==============================
// Error Handling
// ==============================

function clearGroupErrors() {
    const errorIds = [
        "group-name-error",
        "departure-date-error",
        "return-date-error",
        "group-status-error",
        "group-form-error",
    ];

    errorIds.forEach(id => {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = "";
            element.classList.add("d-none");
        }
    });
}


function showGroupFieldError(fieldName, message) {
    const errorMap = {
        name: "group-name-error",
        departure_date: "departure-date-error",
        return_date: "return-date-error",
        status: "group-status-error",
    };

    const errorElement = document.getElementById(errorMap[fieldName]);

    if (errorElement) {
        errorElement.textContent = Array.isArray(message)
            ? message.join(" ")
            : String(message);

        errorElement.classList.remove("d-none");
    }
}


function showGroupFormError(message) {
    const errorElement = document.getElementById("group-form-error");

    if (errorElement) {
        errorElement.textContent = message;
        errorElement.classList.remove("d-none");
    }
}


function displayGroupValidationErrors(error) {
    const data = error.data;

    if (!data || typeof data !== "object") {
        showGroupFormError(error.message || "Something went wrong.");
        return;
    }

    let hasFieldError = false;

    Object.entries(data).forEach(([field, messages]) => {
        if (field === "non_field_errors" || field === "detail") {
            showGroupFormError(
                Array.isArray(messages) ? messages.join(" ") : String(messages)
            );
            return;
        }

        const knownFields = [
            "name",
            "departure_date",
            "return_date",
            "status",
        ];

        if (knownFields.includes(field)) {
            showGroupFieldError(field, messages);
            hasFieldError = true;
        } else {
            showGroupFormError(
                Array.isArray(messages) ? messages.join(" ") : String(messages)
            );
        }
    });

    if (!hasFieldError && !document.getElementById("group-form-error")?.textContent) {
        showGroupFormError(error.message || "Please check the submitted data.");
    }
}


// ==============================
// Load and Display Groups
// ==============================

async function loadGroups() {
    const tableBody = document.getElementById("groups-table-body");
    const errorElement = document.getElementById("groups-error");
    const emptyElement = document.getElementById("groups-empty");

    if (!tableBody) return;

    tableBody.textContent = "";

    if (errorElement) {
        errorElement.textContent = "";
        errorElement.classList.add("d-none");
    }

    if (emptyElement) {
        emptyElement.classList.add("d-none");
    }

    const searchInput = document.getElementById("group-search");
    const statusFilter = document.getElementById("group-status-filter");

    const filters = {
        search: searchInput?.value.trim() || "",
        status: statusFilter?.value || "",
    };

    try {
        const groups = await getGroups(filters);

        if (!Array.isArray(groups) || groups.length === 0) {
            if (emptyElement) {
                emptyElement.textContent = "No groups found.";
                emptyElement.classList.remove("d-none");
            } else {
                const row = document.createElement("tr");
                const cell = document.createElement("td");
                cell.colSpan = 7;
                cell.textContent = "No groups found.";
                row.appendChild(cell);
                tableBody.appendChild(row);
            }

            return;
        }

        groups.forEach(group => {
            const row = document.createElement("tr");

            const values = [
                group.id,
                group.name,
                group.departure_date,
                group.return_date,
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value ?? "-";
                row.appendChild(cell);
            });

            const statusCell = document.createElement("td");
            const statusBadge = document.createElement("span");

            statusBadge.className = "badge bg-secondary";
            statusBadge.textContent = group.status || "-";

            if (group.status === "active") {
                statusBadge.className = "badge bg-success";
            } else if (group.status === "draft") {
                statusBadge.className = "badge bg-warning text-dark";
            } else if (group.status === "completed") {
                statusBadge.className = "badge bg-primary";
            }

            statusCell.appendChild(statusBadge);
            row.appendChild(statusCell);

            const countCell = document.createElement("td");
            countCell.textContent = group.mutamers_count ?? 0;
            row.appendChild(countCell);

            const actionsCell = document.createElement("td");

            // Details link
            const detailsLink = document.createElement("a");
            detailsLink.href = `/app/groups/${group.id}/`;
            detailsLink.className = "btn btn-sm btn-outline-info me-2";
            detailsLink.textContent = "Details";

            // Edit button
            const editButton = document.createElement("button");
            editButton.type = "button";
            editButton.className = "btn btn-sm btn-outline-primary me-2";
            editButton.textContent = "Edit";
            editButton.dataset.action = "edit";
            editButton.dataset.groupId = group.id;

            // Delete button
            const deleteButton = document.createElement("button");
            deleteButton.type = "button";
            deleteButton.className = "btn btn-sm btn-outline-danger";
            deleteButton.textContent = "Delete";
            deleteButton.dataset.action = "delete";
            deleteButton.dataset.groupId = group.id;

            actionsCell.appendChild(detailsLink);
            actionsCell.appendChild(editButton);
            actionsCell.appendChild(deleteButton);

            row.appendChild(actionsCell);
            tableBody.appendChild(row);
        });

    } catch (error) {
        console.error("Error loading groups:", error);

        if (errorElement) {
            errorElement.textContent =
                error.message || "Failed to load groups.";
            errorElement.classList.remove("d-none");
        }
    }
}


// ==============================
// Open Add Group Modal
// ==============================

function openAddGroupModal() {
    editingGroupId = null;

    const form = document.getElementById("group-form");
    const title = document.getElementById("group-modal-title");
    const saveButton = document.getElementById("save-group-button");

    form.reset();
    clearGroupErrors();

    if (title) {
        title.textContent = "Add New Group";
    }

    if (saveButton) {
        saveButton.textContent = "Save Group";
    }

    groupModal.show();
}


// ==============================
// Open Edit Group Modal
// ==============================

async function openEditGroupModal(groupId) {
    try {
        clearGroupErrors();

        const group = await getGroup(groupId);

        editingGroupId = groupId;

        document.getElementById("group-name").value = group.name || "";
        document.getElementById("departure-date").value =
            group.departure_date || "";
        document.getElementById("return-date").value =
            group.return_date || "";
        document.getElementById("group-status").value =
            group.status || "draft";

        document.getElementById("group-modal-title").textContent =
            "Edit Group";

        document.getElementById("save-group-button").textContent =
            "Update Group";

        groupModal.show();

    } catch (error) {
        alert(error.message || "Could not load group details.");
    }
}


// ==============================
// Save Group (Create / Update)
// ==============================

async function handleGroupFormSubmit(event) {
    event.preventDefault();

    clearGroupErrors();

    const saveButton = document.getElementById("save-group-button");

    const groupData = {
        name: document.getElementById("group-name").value.trim(),
        departure_date: document.getElementById("departure-date").value,
        return_date: document.getElementById("return-date").value,
        status: document.getElementById("group-status").value,
    };

    const originalButtonText = saveButton.textContent;

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    try {
        if (editingGroupId) {
            await updateGroup(editingGroupId, groupData);
        } else {
            await createGroup(groupData);
        }

        groupModal.hide();

        document.getElementById("group-form").reset();

        editingGroupId = null;

        await loadGroups();

    } catch (error) {
        console.error("Error saving group:", error);

        if (error.status === 400) {
            displayGroupValidationErrors(error);
        } else {
            showGroupFormError(error.message || "Could not save group.");
        }

    } finally {
        saveButton.disabled = false;
        saveButton.textContent = originalButtonText;
    }
}


// ==============================
// Delete Group
// ==============================

async function handleGroupTableClick(event) {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const groupId = button.dataset.groupId;
    const action = button.dataset.action;

    if (action === "edit") {
        await openEditGroupModal(groupId);
        return;
    }

    if (action === "delete") {
        const confirmed = confirm(
            "Are you sure you want to delete this group?"
        );

        if (!confirmed) return;

        button.disabled = true;

        try {
            await deleteGroup(groupId);
            await loadGroups();

        } catch (error) {
            console.error("Error deleting group:", error);
            alert(error.message || "Could not delete group.");

        } finally {
            button.disabled = false;
        }
    }
}


// ==============================
// Search, Filter and Initialization
// ==============================

document.addEventListener("DOMContentLoaded", () => {
    const searchInput = document.getElementById("group-search");
    const statusFilter = document.getElementById("group-status-filter");

    const addGroupButton = document.getElementById("add-group-button");
    const modalElement = document.getElementById("group-modal");
    const groupForm = document.getElementById("group-form");
    const tableBody = document.getElementById("groups-table-body");

    if (modalElement && groupForm) {
        groupModal = new bootstrap.Modal(modalElement);
    }

    // Load groups when the page opens
    loadGroups();

    // Search with 300ms debounce
    let searchTimeout;

    if (searchInput) {
        searchInput.addEventListener("input", () => {
            clearTimeout(searchTimeout);

            searchTimeout = setTimeout(() => {
                loadGroups();
            }, 300);
        });
    }

    // Filter by status
    if (statusFilter) {
        statusFilter.addEventListener("change", loadGroups);
    }

    // Open Add Group modal
    if (addGroupButton && groupModal) {
        addGroupButton.addEventListener("click", openAddGroupModal);
    }

    // Create or update group
    if (groupForm) {
        groupForm.addEventListener("submit", handleGroupFormSubmit);
    }

    // Edit and Delete buttons
    if (tableBody) {
        tableBody.addEventListener("click", handleGroupTableClick);
    }

    // Clear old validation errors when the modal closes
    if (modalElement) {
        modalElement.addEventListener("hidden.bs.modal", () => {
            clearGroupErrors();
        });
    }
});
