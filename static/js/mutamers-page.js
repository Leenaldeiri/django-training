
// ==============================
// Mutamers Page
// ==============================

let mutamerModal = null;
let editingMutamerId = null;
let currentMutamerPage = 1;
let isAdmin = false;


// ==============================
// Error Handling
// ==============================

function clearMutamerErrors() {
    const errorIds = [
        "mutamer-full-name-error",
        "mutamer-passport-number-error",
        "mutamer-nationality-error",
        "mutamer-date-of-birth-error",
        "mutamer-form-error",
    ];

    errorIds.forEach(id => {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = "";
            element.classList.add("d-none");
        }
    });

    [
        "mutamer-full-name",
        "mutamer-passport-number",
        "mutamer-nationality",
        "mutamer-date-of-birth",
    ].forEach(id => {
        document.getElementById(id)?.classList.remove("is-invalid");
    });
}


function showMutamerFieldError(fieldName, messages) {
    const errorMap = {
        full_name: {
            error: "mutamer-full-name-error",
            input: "mutamer-full-name",
        },
        passport_number: {
            error: "mutamer-passport-number-error",
            input: "mutamer-passport-number",
        },
        nationality: {
            error: "mutamer-nationality-error",
            input: "mutamer-nationality",
        },
        date_of_birth: {
            error: "mutamer-date-of-birth-error",
            input: "mutamer-date-of-birth",
        },
    };

    const fields = errorMap[fieldName];

    if (!fields) return;

    const errorElement = document.getElementById(fields.error);
    const inputElement = document.getElementById(fields.input);

    if (errorElement) {
        errorElement.textContent = Array.isArray(messages)
            ? messages.join(" ")
            : String(messages);

        errorElement.classList.remove("d-none");
    }

    if (inputElement) {
        inputElement.classList.add("is-invalid");
    }
}


function showMutamerFormError(message) {
    const errorElement = document.getElementById("mutamer-form-error");

    if (errorElement) {
        errorElement.textContent = message;
        errorElement.classList.remove("d-none");
    }
}


function displayMutamerValidationErrors(error) {
    const data = error.data;

    if (!data || typeof data !== "object") {
        showMutamerFormError(
            error.message || "Something went wrong."
        );
        return;
    }

    let hasFieldError = false;

    Object.entries(data).forEach(([field, messages]) => {
        const knownFields = [
            "full_name",
            "passport_number",
            "nationality",
            "date_of_birth",
        ];

        if (knownFields.includes(field)) {
            showMutamerFieldError(field, messages);
            hasFieldError = true;
        } else {
            const message = Array.isArray(messages)
                ? messages.join(" ")
                : String(messages);

            showMutamerFormError(message);
        }
    });

    if (!hasFieldError &&
        document.getElementById("mutamer-form-error")?.classList.contains("d-none")) {
        showMutamerFormError(
            error.message || "Please check the submitted data."
        );
    }
}


// ==============================
// Loading Skeleton
// ==============================

function showMutamersSkeleton(tableBody) {
    tableBody.innerHTML = "";

    for (let i = 0; i < 3; i++) {
        const row = document.createElement("tr");

        for (let j = 0; j < 7; j++) {
            const cell = document.createElement("td");
            const skeleton = document.createElement("span");

            skeleton.className = "placeholder-glow";
            skeleton.innerHTML =
                '<span class="placeholder col-8"></span>';

            cell.appendChild(skeleton);
            row.appendChild(cell);
        }

        tableBody.appendChild(row);
    }
}


// ==============================
// Load Current User Permissions
// ==============================

async function loadMutamersUser() {
    try {
        const user = await getCurrentUser();

        isAdmin = Boolean(user.is_admin);

    } catch (error) {
        console.error("Could not load user permissions:", error);
        throw error;
    }
}


// ==============================
// Load and Display Mutamers
// ==============================

async function loadMutamers(page = 1) {
    const tableBody = document.getElementById("mutamers-table-body");
    const errorElement = document.getElementById("mutamers-error");
    const errorMessage = document.getElementById("mutamers-error-message");
    const emptyElement = document.getElementById("mutamers-empty");

    if (!tableBody) return;

    currentMutamerPage = page;

    errorMessage.textContent = "";
    errorElement.classList.add("d-none");
    emptyElement.classList.add("d-none");

    const search = document.getElementById("mutamer-search").value.trim();
    const hasImage = document.getElementById("mutamer-image-filter").value;

    const params = {
        search: search,
        has_image: hasImage,
        page: page,
    };

    showMutamersSkeleton(tableBody);

    try {
        const response = await getMutamers(params);

        tableBody.textContent = "";

        const mutamers = response.results || [];

        if (mutamers.length === 0) {
            emptyElement.classList.remove("d-none");
        }

        mutamers.forEach(mutamer => {
            const row = document.createElement("tr");

            const values = [
                mutamer.id,
                mutamer.full_name,
                mutamer.passport_number,
                mutamer.nationality,
                mutamer.date_of_birth,
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value ?? "-";
                row.appendChild(cell);
            });

            // Passport image status
            const imageCell = document.createElement("td");
            const imageBadge = document.createElement("span");

            if (mutamer.has_passport_image) {
                imageBadge.className = "badge bg-success";
                imageBadge.textContent = "Uploaded";
            } else {
                imageBadge.className = "badge bg-warning text-dark";
                imageBadge.textContent = "Missing";
            }

            imageCell.appendChild(imageBadge);
            row.appendChild(imageCell);

            // Actions
            const actionsCell = document.createElement("td");

            const editButton = document.createElement("button");

            editButton.type = "button";
            editButton.className = "btn btn-sm btn-outline-primary me-2";
            editButton.textContent = "Edit";
            editButton.dataset.action = "edit";
            editButton.dataset.mutamerId = mutamer.id;

            actionsCell.appendChild(editButton);

            // Only admins can see the Delete button
            if (isAdmin) {
                const deleteButton = document.createElement("button");

                deleteButton.type = "button";
                deleteButton.className = "btn btn-sm btn-outline-danger";
                deleteButton.textContent = "Delete";
                deleteButton.dataset.action = "delete";
                deleteButton.dataset.mutamerId = mutamer.id;

                actionsCell.appendChild(deleteButton);
            }

            row.appendChild(actionsCell);
            tableBody.appendChild(row);
        });

        updateMutamersPagination(response);

    } catch (error) {
        console.error("Error loading Mutamers:", error);

        tableBody.textContent = "";

        errorMessage.textContent =
            error.message || "Failed to load Mutamers. Please try again.";

        errorElement.classList.remove("d-none");

        showToast("Could not load Mutamers.", "error");
    }
}


// ==============================
// Pagination
// ==============================

function updateMutamersPagination(response) {
    const info = document.getElementById("mutamers-pagination-info");
    const previousButton = document.getElementById(
        "mutamers-previous-button"
    );
    const nextButton = document.getElementById(
        "mutamers-next-button"
    );

    const currentPage = response.current_page || 1;
    const totalPages = response.num_pages || 0;
    const totalCount = response.count || 0;

    info.textContent = totalCount > 0
        ? `Page ${currentPage} of ${totalPages} (${totalCount} Mutamers)`
        : "No results";

    previousButton.disabled = !response.previous;
    nextButton.disabled = !response.next;
}


// ==============================
// Open Add Mutamer Modal
// ==============================

function openAddMutamerModal() {
    editingMutamerId = null;

    const form = document.getElementById("mutamer-form");
    const saveButton = document.getElementById("save-mutamer-button");

    form.reset();
    clearMutamerErrors();

    saveButton.disabled = false;
    saveButton.textContent = "Save Mutamer";

    document.getElementById("mutamer-modal-title").textContent =
        "Add New Mutamer";

    mutamerModal.show();
}


// ==============================
// Open Edit Mutamer Modal
// ==============================

async function openEditMutamerModal(mutamerId) {
    try {
        clearMutamerErrors();

        const mutamer = await getMutamer(mutamerId);

        editingMutamerId = mutamerId;

        document.getElementById("mutamer-full-name").value =
            mutamer.full_name || "";

        document.getElementById("mutamer-passport-number").value =
            mutamer.passport_number || "";

        document.getElementById("mutamer-nationality").value =
            mutamer.nationality || "";

        document.getElementById("mutamer-date-of-birth").value =
            mutamer.date_of_birth || "";

        document.getElementById("mutamer-modal-title").textContent =
            "Edit Mutamer";

        document.getElementById("save-mutamer-button").textContent =
            "Update Mutamer";

        mutamerModal.show();

    } catch (error) {
        console.error("Error loading Mutamer:", error);
        showToast(error.message || "Could not load Mutamer details.", "error");
    }
}


// ==============================
// Save Mutamer (Create / Update)
// ==============================

async function handleMutamerFormSubmit(event) {
    event.preventDefault();

    const saveButton = document.getElementById("save-mutamer-button");

    // Prevent duplicate submissions
    if (saveButton.disabled) return;

    clearMutamerErrors();

    const mutamerData = {
        full_name: document.getElementById("mutamer-full-name").value.trim(),
        passport_number: document.getElementById("mutamer-passport-number").value.trim(),
        nationality: document.getElementById("mutamer-nationality").value.trim(),
        date_of_birth: document.getElementById("mutamer-date-of-birth").value,
    };

    const originalButtonText = saveButton.textContent;

    saveButton.disabled = true;
    saveButton.textContent = editingMutamerId
        ? "Updating..."
        : "Saving...";

    try {
        if (editingMutamerId) {
            await updateMutamer(editingMutamerId, mutamerData);
            showToast("Mutamer updated successfully.", "success");
        } else {
            await createMutamer(mutamerData);
            showToast("Mutamer created successfully.", "success");
        }

        mutamerModal.hide();
        document.getElementById("mutamer-form").reset();
        editingMutamerId = null;

        await loadMutamers(1);

    } catch (error) {
        console.error("Error saving Mutamer:", error);

        if (error.status === 400) {
            displayMutamerValidationErrors(error);
        } else {
            showMutamerFormError(
                error.message || "Could not save Mutamer."
            );

            showToast(error.message || "Could not save Mutamer.", "error");
        }

    } finally {
        saveButton.disabled = false;
        saveButton.textContent = editingMutamerId
            ? "Update Mutamer"
            : "Save Mutamer";
    }
}


// ==============================
// Delete Mutamer
// ==============================

async function handleMutamerTableClick(event) {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const mutamerId = button.dataset.mutamerId;
    const action = button.dataset.action;

    if (action === "edit") {
        await openEditMutamerModal(mutamerId);
        return;
    }

    if (action === "delete") {
        if (!isAdmin || button.disabled) return;

        const confirmed = confirm(
            "Are you sure you want to delete this Mutamer?"
        );

        if (!confirmed) return;

        button.disabled = true;

        try {
            await deleteMutamer(mutamerId);

            showToast("Mutamer deleted successfully.", "success");

            await loadMutamers(currentMutamerPage);

        } catch (error) {
            console.error("Error deleting Mutamer:", error);

            showToast(error.message || "Could not delete Mutamer.", "error");

        } finally {
            button.disabled = false;
        }
    }
}


// ==============================
// Initialize Mutamers Page
// ==============================

document.addEventListener("DOMContentLoaded", async () => {
    const searchInput = document.getElementById("mutamer-search");
    const imageFilter = document.getElementById("mutamer-image-filter");

    const addButton = document.getElementById("add-mutamer-button");
    const modalElement = document.getElementById("mutamer-modal");
    const form = document.getElementById("mutamer-form");
    const tableBody = document.getElementById("mutamers-table-body");

    if (!tableBody) return;

    if (modalElement) {
        mutamerModal = new bootstrap.Modal(modalElement);
    }

    try {
        await loadMutamersUser();
        await loadMutamers(1);

    } catch (error) {
        console.error("Could not initialize Mutamers page:", error);

        const errorElement = document.getElementById("mutamers-error");
        const errorMessage = document.getElementById("mutamers-error-message");

        errorMessage.textContent =
            error.message || "Could not initialize the page. Please try again.";

        errorElement.classList.remove("d-none");
    }

    // Search with debounce
    let searchTimeout;

    if (searchInput) {
        searchInput.addEventListener("input", () => {
            clearTimeout(searchTimeout);

            searchTimeout = setTimeout(() => {
                loadMutamers(1);
            }, 300);
        });
    }

    // Filter by passport image
    if (imageFilter) {
        imageFilter.addEventListener("change", () => {
            loadMutamers(1);
        });
    }

    // Add Mutamer
    if (addButton && mutamerModal) {
        addButton.addEventListener("click", openAddMutamerModal);
    }

    // Create / Update
    if (form) {
        form.addEventListener("submit", handleMutamerFormSubmit);
    }

    // Edit / Delete
    tableBody.addEventListener("click", handleMutamerTableClick);

    // Retry loading Mutamers
    document.getElementById("retry-mutamers-button")
        ?.addEventListener("click", () => {
            loadMutamers(currentMutamerPage);
        });

    // Empty state add button
    document.getElementById("empty-add-mutamer-button")
        ?.addEventListener("click", () => {
            openAddMutamerModal();
        });

    // Pagination buttons
    document.getElementById("mutamers-previous-button")
        .addEventListener("click", () => {
            if (currentMutamerPage > 1) {
                loadMutamers(currentMutamerPage - 1);
            }
        });

    document.getElementById("mutamers-next-button")
        .addEventListener("click", () => {
            loadMutamers(currentMutamerPage + 1);
        });

    // Clear validation errors when modal closes
    if (modalElement) {
        modalElement.addEventListener("hidden.bs.modal", () => {
            clearMutamerErrors();
        });
    }
});
