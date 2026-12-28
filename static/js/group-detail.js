
// ==============================
// Group Details
// ==============================

let currentGroupId = null;
let currentGroup = null;
let passportModal = null;
let previewObjectUrl = null;


// ==============================
// Load Group Details
// ==============================

async function loadGroupDetails() {
    const loading = document.getElementById("group-loading");
    const content = document.getElementById("group-content");
    const errorElement = document.getElementById("group-error");
    const addError = document.getElementById("add-mutamer-error");

    try {
        loading.classList.remove("d-none");
        content.classList.add("d-none");
        errorElement.classList.add("d-none");

        currentGroup = await getGroup(currentGroupId);

        renderGroupDetails(currentGroup);

        loading.classList.add("d-none");
        content.classList.remove("d-none");

    } catch (error) {
        loading.classList.add("d-none");
        errorElement.textContent = error.message;
        errorElement.classList.remove("d-none");
        return;
    }

    // Load available Mutamers separately.
    // If this request fails, group details remain visible.
    try {
        addError.classList.add("d-none");
        await loadAvailableMutamers();

    } catch (error) {
        addError.textContent =
            `Could not load available Mutamers: ${error.message}`;

        addError.classList.remove("d-none");
    }
}


// ==============================
// Render Group Information
// ==============================

function renderGroupDetails(group) {
    document.getElementById("group-name").textContent = group.name;

    document.getElementById("departure-date").textContent =
        group.departure_date || "-";

    document.getElementById("return-date").textContent =
        group.return_date || "-";

    const statusBadge = document.getElementById("group-status");

    statusBadge.textContent = group.status;
    statusBadge.className = "badge";

    if (group.status === "active") {
        statusBadge.classList.add("bg-success");

    } else if (group.status === "draft") {
        statusBadge.classList.add("bg-warning", "text-dark");

    } else {
        statusBadge.classList.add("bg-primary");
    }

    const mutamers = group.mutamers || [];
    const total = mutamers.length;

    // Age Group Counts
    const children = mutamers.filter(
        mutamer => mutamer.age_group === "child"
    ).length;

    const adults = mutamers.filter(
        mutamer => mutamer.age_group === "adult"
    ).length;

    const seniors = mutamers.filter(
        mutamer => mutamer.age_group === "senior"
    ).length;

    document.getElementById("children-count").textContent = children;
    document.getElementById("adults-count").textContent = adults;
    document.getElementById("seniors-count").textContent = seniors;

    const uploaded = mutamers.filter(
        mutamer => mutamer.has_passport_image
    ).length;

    const percentage = total
        ? Math.round((uploaded / total) * 100)
        : 0;

    document.getElementById("total-mutamers").textContent = total;

    document.getElementById("passport-progress-text").textContent =
        `${uploaded} / ${total}`;

    const progress = document.getElementById("passport-progress");

    progress.style.width = `${percentage}%`;
    progress.textContent = `${percentage}%`;
    progress.setAttribute("aria-valuenow", percentage);

    const activateButton = document.getElementById(
        "activate-group-button"
    );

    if (group.status === "draft") {
        activateButton.classList.remove("d-none");
    } else {
        activateButton.classList.add("d-none");
    }

    // Import is not allowed for completed groups.
    const importButton = document.getElementById("import-mrz-button");

    if (importButton) {
        importButton.disabled = group.status === "completed";
    }

    renderMutamers(mutamers);
}


// ==============================
// Render Mutamers
// ==============================

function renderMutamers(mutamers) {
    const tableBody = document.getElementById("mutamers-table-body");
    const emptyElement = document.getElementById("no-mutamers");

    tableBody.textContent = "";

    if (!mutamers.length) {
        emptyElement.classList.remove("d-none");
        return;
    }

    emptyElement.classList.add("d-none");

    mutamers.forEach(mutamer => {
        const row = document.createElement("tr");

        const fields = [
            mutamer.full_name,
            mutamer.passport_number,
            mutamer.nationality_name || mutamer.nationality
        ];

        fields.forEach(value => {
            const cell = document.createElement("td");
            cell.textContent = value || "-";
            row.appendChild(cell);
        });

        const imageCell = document.createElement("td");

        if (mutamer.has_passport_image && mutamer.passport_image_url) {
            const image = document.createElement("img");

            image.src = mutamer.passport_image_url;
            image.alt = "Passport";
            image.style.width = "65px";
            image.style.height = "45px";
            image.style.objectFit = "cover";
            image.className = "rounded";

            imageCell.appendChild(image);

        } else {
            imageCell.textContent = "Missing";
            imageCell.className = "text-danger";
        }

        row.appendChild(imageCell);

        const actionsCell = document.createElement("td");

        const uploadButton = document.createElement("button");

        uploadButton.type = "button";
        uploadButton.className =
            "btn btn-sm btn-outline-primary me-2";
        uploadButton.textContent = "Upload Passport";
        uploadButton.dataset.action = "upload";
        uploadButton.dataset.mutamerId = mutamer.id;

        actionsCell.appendChild(uploadButton);

        const removeButton = document.createElement("button");

        removeButton.type = "button";
        removeButton.className =
            "btn btn-sm btn-outline-danger";
        removeButton.textContent = "Remove";
        removeButton.dataset.action = "remove";
        removeButton.dataset.mutamerId = mutamer.id;

        actionsCell.appendChild(removeButton);

        row.appendChild(actionsCell);
        tableBody.appendChild(row);
    });
}


// ==============================
// Load Available Mutamers
// ==============================

async function loadAvailableMutamers() {
    const select = document.getElementById("available-mutamers");

    select.innerHTML = '<option value="">Select a Mutamer</option>';

    const firstPage = await getMutamers({ page: 1 });

    let mutamers = firstPage.results || [];

    const totalPages = firstPage.num_pages || 1;

    for (let page = 2; page <= totalPages; page++) {
        const data = await getMutamers({ page });

        mutamers = mutamers.concat(data.results || []);
    }

    mutamers
        .filter(mutamer => !mutamer.group)
        .forEach(mutamer => {
            const option = document.createElement("option");

            option.value = mutamer.id;
            option.textContent = mutamer.full_name;

            select.appendChild(option);
        });
}


// ==============================
// Add Mutamer
// ==============================

async function handleAddMutamer() {
    const select = document.getElementById("available-mutamers");
    const errorElement = document.getElementById("add-mutamer-error");
    const button = document.getElementById("add-mutamer-button");

    errorElement.classList.add("d-none");

    if (!select.value) {
        errorElement.textContent = "Please select a Mutamer.";
        errorElement.classList.remove("d-none");
        return;
    }

    button.disabled = true;

    try {
        await apiRequest(`groups/${currentGroupId}/add-mutamer/`, {
            method: "POST",
            body: JSON.stringify({
                mutamer_id: Number(select.value)
            })
        });

        await loadGroupDetails();

    } catch (error) {
        errorElement.textContent = error.message;
        errorElement.classList.remove("d-none");

    } finally {
        button.disabled = false;
    }
}


// ==============================
// Remove Mutamer
// ==============================

async function handleRemoveMutamer(mutamerId) {
    if (!confirm("Remove this Mutamer from the group?")) {
        return;
    }

    try {
        await apiRequest(`groups/${currentGroupId}/remove-mutamer/`, {
            method: "POST",
            body: JSON.stringify({
                mutamer_id: Number(mutamerId)
            })
        });

        await loadGroupDetails();

    } catch (error) {
        alert(error.message);
    }
}


// ==============================
// Passport Preview
// ==============================

function clearPassportPreview() {
    const preview = document.getElementById("passport-preview");

    if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = null;
    }

    preview.src = "";
    preview.classList.add("d-none");
}


// ==============================
// Open Passport Upload Modal
// ==============================

function openPassportModal(mutamerId) {
    document.getElementById("upload-mutamer-id").value = mutamerId;

    document.getElementById("passport-file").value = "";

    clearPassportPreview();

    document.getElementById("upload-error").classList.add("d-none");

    passportModal.show();
}


// ==============================
// Validate Passport Image
// ==============================

function previewPassportFile(file) {
    const preview = document.getElementById("passport-preview");
    const errorElement = document.getElementById("upload-error");
    const fileInput = document.getElementById("passport-file");

    errorElement.classList.add("d-none");
    clearPassportPreview();

    if (!file) {
        return false;
    }

    const allowedTypes = ["image/jpeg", "image/png"];

    if (!allowedTypes.includes(file.type)) {
        errorElement.textContent =
            "Only JPG and PNG images are allowed.";

        errorElement.classList.remove("d-none");
        fileInput.value = "";

        return false;
    }

    if (file.size > 2 * 1024 * 1024) {
        errorElement.textContent =
            "Image size must not exceed 2MB.";

        errorElement.classList.remove("d-none");
        fileInput.value = "";

        return false;
    }

    previewObjectUrl = URL.createObjectURL(file);

    preview.src = previewObjectUrl;
    preview.classList.remove("d-none");

    return true;
}


// ==============================
// Handle Passport File Selection
// ==============================

function handlePassportFileChange(event) {
    const file = event.target.files[0];

    previewPassportFile(file);
}


// ==============================
// Passport Drag and Drop
// ==============================

function setupPassportDragAndDrop() {
    const dropZone = document.getElementById("passport-drop-zone");
    const fileInput = document.getElementById("passport-file");

    if (!dropZone || !fileInput) {
        return;
    }

    ["dragenter", "dragover"].forEach(eventName => {
        dropZone.addEventListener(eventName, event => {
            event.preventDefault();
            event.stopPropagation();

            dropZone.classList.add("border-primary", "bg-light");
        });
    });

    ["dragleave", "dragend"].forEach(eventName => {
        dropZone.addEventListener(eventName, event => {
            event.preventDefault();
            event.stopPropagation();

            dropZone.classList.remove("border-primary", "bg-light");
        });
    });

    dropZone.addEventListener("drop", event => {
        event.preventDefault();
        event.stopPropagation();

        dropZone.classList.remove("border-primary", "bg-light");

        const files = event.dataTransfer.files;

        if (!files.length) {
            return;
        }

        fileInput.files = files;

        previewPassportFile(files[0]);
    });
}


// ==============================
// Upload Passport Image
// ==============================

async function handlePassportUpload() {
    const mutamerId = document.getElementById("upload-mutamer-id").value;
    const fileInput = document.getElementById("passport-file");
    const errorElement = document.getElementById("upload-error");
    const button = document.getElementById("upload-passport-button");

    errorElement.classList.add("d-none");

    if (!fileInput.files.length) {
        errorElement.textContent = "Please select an image.";
        errorElement.classList.remove("d-none");
        return;
    }

    button.disabled = true;

    try {
        await uploadPassportImage(mutamerId, fileInput.files[0]);

        passportModal.hide();

        await loadGroupDetails();

    } catch (error) {
        errorElement.textContent =
            error.data?.error ||
            error.data?.detail ||
            error.message;

        errorElement.classList.remove("d-none");

    } finally {
        button.disabled = false;
    }
}


// ==============================
// Activate Group
// ==============================

async function handleActivateGroup() {
    const errorElement = document.getElementById("activation-error");
    const button = document.getElementById("activate-group-button");

    errorElement.classList.add("d-none");

    if (!confirm("Are you sure you want to activate this group?")) {
        return;
    }

    button.disabled = true;

    try {
        await apiRequest(`groups/${currentGroupId}/`, {
            method: "PATCH",
            body: JSON.stringify({
                status: "active"
            })
        });

        await loadGroupDetails();

    } catch (error) {
        const data = error.data || {};

        const statusErrors = data.status || data.detail || data.error;

        let message = "";

        if (Array.isArray(statusErrors)) {
            message = statusErrors.join(" ");

        } else if (statusErrors) {
            message = String(statusErrors);

        } else {
            message = error.message;
        }

        errorElement.textContent = message;
        errorElement.classList.remove("d-none");

    } finally {
        button.disabled = false;
    }
}


// ==============================
// Bulk MRZ Import
// ==============================

// Read MRZ text from the textarea or TXT file.
async function getMRZImportText() {
    const textArea = document.getElementById("mrz-import-text");
    const fileInput = document.getElementById("mrz-import-file");

    if (fileInput.files.length) {
        return await fileInput.files[0].text();
    }

    return textArea.value;
}


// Display import error.
function showMRZImportError(message) {
    const errorElement = document.getElementById("mrz-import-error");

    errorElement.textContent = message;
    errorElement.classList.remove("d-none");
}


// Render the results returned by the API.
function renderMRZImportResults(data) {
    const resultsContainer = document.getElementById(
        "mrz-import-results"
    );

    const resultsBody = document.getElementById(
        "mrz-import-results-body"
    );

    document.getElementById("mrz-created").textContent =
        data.created ?? 0;

    document.getElementById("mrz-updated").textContent =
        data.updated ?? 0;

    document.getElementById("mrz-failed").textContent =
        data.failed ?? 0;

    resultsBody.textContent = "";

    (data.results || []).forEach(result => {
        const row = document.createElement("tr");

        const lineCell = document.createElement("td");
        lineCell.textContent = result.line ?? "-";
        row.appendChild(lineCell);

        const passportCell = document.createElement("td");
        passportCell.textContent = result.passport_number || "-";
        row.appendChild(passportCell);

        const nameCell = document.createElement("td");
        nameCell.textContent = result.name || "-";
        row.appendChild(nameCell);

        const statusCell = document.createElement("td");
        const statusBadge = document.createElement("span");

        statusBadge.className = "badge";

        if (result.status === "created") {
            statusBadge.classList.add("bg-success");
            statusBadge.textContent = "Created";

        } else if (result.status === "updated") {
            statusBadge.classList.add("bg-primary");
            statusBadge.textContent = "Updated";

        } else {
            statusBadge.classList.add("bg-danger");
            statusBadge.textContent = "Failed";
        }

        statusCell.appendChild(statusBadge);
        row.appendChild(statusCell);

        // Display each error on a separate visible line.
        const reasonCell = document.createElement("td");

        let errors = result.errors || [];

        if (!Array.isArray(errors)) {
            errors = [errors];
        }

        const errorMessages = errors
            .map(error => String(error).trim())
            .filter(Boolean);

        if (errorMessages.length > 0) {
            reasonCell.textContent = errorMessages.join("\n");
            reasonCell.style.whiteSpace = "pre-line";
        } else {
            reasonCell.textContent = "-";
        }

        row.appendChild(reasonCell);

        resultsBody.appendChild(row);
    });

    resultsContainer.classList.remove("d-none");
}


// Submit bulk MRZ import.
async function handleMRZImport() {
    const button = document.getElementById(
        "start-mrz-import-button"
    );

    const errorElement = document.getElementById(
        "mrz-import-error"
    );

    const resultsContainer = document.getElementById(
        "mrz-import-results"
    );

    errorElement.classList.add("d-none");
    resultsContainer.classList.add("d-none");

    button.disabled = true;
    button.textContent = "Importing...";

    try {
        const mrzText = await getMRZImportText();

        if (!mrzText.trim()) {
            throw new Error(
                "Please paste MRZ text or select a TXT file."
            );
        }

        const data = await apiRequest(
            `groups/${currentGroupId}/import-mrz/`,
            {
                method: "POST",
                body: JSON.stringify({
                    mrz_text: mrzText
                })
            }
        );

        renderMRZImportResults(data);

        // Refresh group details and passport progress
        // without reloading the browser page.
        await loadGroupDetails();

        // Clear the input after a successful API response.
        document.getElementById("mrz-import-text").value = "";
        document.getElementById("mrz-import-file").value = "";

    } catch (error) {
        showMRZImportError(
            error.data?.detail ||
            error.message ||
            "MRZ import failed."
        );

    } finally {
        button.disabled = false;
        button.innerHTML =
            '<i class="bi bi-upload"></i> Import Passports';
    }
}


// ==============================
// Table Actions
// ==============================

function handleMutamersTableClick(event) {
    const button = event.target.closest("button[data-action]");

    if (!button) {
        return;
    }

    const action = button.dataset.action;
    const mutamerId = button.dataset.mutamerId;

    if (action === "upload") {
        openPassportModal(mutamerId);
    }

    if (action === "remove") {
        handleRemoveMutamer(mutamerId);
    }
}


// ==============================
// Initialize Page
// ==============================

document.addEventListener("DOMContentLoaded", () => {
    const pathParts = window.location.pathname
        .split("/")
        .filter(Boolean);

    currentGroupId = pathParts[pathParts.length - 1];

    passportModal = new bootstrap.Modal(
        document.getElementById("passport-modal")
    );

    loadGroupDetails();

    document.getElementById("add-mutamer-button")
        .addEventListener("click", handleAddMutamer);

    document.getElementById("mutamers-table-body")
        .addEventListener("click", handleMutamersTableClick);

    document.getElementById("passport-file")
        .addEventListener("change", handlePassportFileChange);

    document.getElementById("upload-passport-button")
        .addEventListener("click", handlePassportUpload);

    document.getElementById("activate-group-button")
        .addEventListener("click", handleActivateGroup);

    // Bulk MRZ Import
    const importButton = document.getElementById(
        "start-mrz-import-button"
    );

    if (importButton) {
        importButton.addEventListener("click", handleMRZImport);
    }

    setupPassportDragAndDrop();

    document.getElementById("passport-modal")
        .addEventListener("hidden.bs.modal", clearPassportPreview);
});
