
// ==============================
// Mutamers Page
// ==============================

let mutamerModal = null;
let editingMutamerId = null;
let currentMutamerPage = 1;
let isAdmin = false;

let mrzTimeout = null;
let mrzRequestId = 0;
let lastParsedMRZData = null;
let existingMutamerFromMRZ = null;


// ==============================
// MRZ Field Mapping
// ==============================

const mrzFieldMapping = {
    full_name: "mutamer-full-name",
    surname: "mutamer-surname",
    given_names: "mutamer-given-names",
    passport_number: "mutamer-passport-number",
    nationality: "mutamer-nationality",
    date_of_birth: "mutamer-date-of-birth",
    sex: "mutamer-sex",
    issuing_country: "mutamer-issuing-country",
    passport_expiry_date: "mutamer-passport-expiry-date",
    personal_number: "mutamer-personal-number",
};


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

    inputElement?.classList.add("is-invalid");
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
        showMutamerFormError(error.message || "Something went wrong.");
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

    if (
        !hasFieldError &&
        document.getElementById("mutamer-form-error")
            ?.classList.contains("d-none")
    ) {
        showMutamerFormError(
            error.message || "Please check the submitted data."
        );
    }
}


// ==============================
// MRZ Helpers
// ==============================

function getMRZLine1() {
    return document.getElementById("mutamer-mrz-line1")?.value.trim() || "";
}


function getMRZLine2() {
    return document.getElementById("mutamer-mrz-line2")?.value.trim() || "";
}


function setMRZLines(line1, line2) {
    const line1Input = document.getElementById("mutamer-mrz-line1");
    const line2Input = document.getElementById("mutamer-mrz-line2");

    if (line1Input) {
        line1Input.value = line1 || "";
    }

    if (line2Input) {
        line2Input.value = line2 || "";
    }

    updateMRZCounters();
}


function updateMRZCounters() {
    const line1 = getMRZLine1();
    const line2 = getMRZLine2();

    const counter1 = document.getElementById("mutamer-mrz-line1-count");
    const counter2 = document.getElementById("mutamer-mrz-line2-count");

    if (counter1) counter1.textContent = `${line1.length} / 44`;
    if (counter2) counter2.textContent = `${line2.length} / 44`;
}


// ==============================
// MRZ Error Display - FIXED
// ==============================

function showMRZError(messages) {
    const errorElement = document.getElementById("mutamer-mrz-error");
    const successElement = document.getElementById("mutamer-mrz-success");

    if (!errorElement) return;

    // Clear previous error content.
    errorElement.replaceChildren();

    // Convert errors into an array.
    let errors;

    if (Array.isArray(messages)) {
        errors = messages;
    } else {
        errors = String(messages || "")
            .split(/\r?\n/)
            .map(message => message.trim())
            .filter(Boolean);
    }

    // Remove empty messages.
    errors = errors
        .map(message => String(message).trim())
        .filter(Boolean);

    if (errors.length === 0) {
        errorElement.classList.add("d-none");
        successElement?.classList.add("d-none");
        return;
    }

    // Display multiple errors as separate list items.
    if (errors.length > 1) {
        const list = document.createElement("ul");

        list.className = "mb-0 ps-3";

        errors.forEach(message => {
            const item = document.createElement("li");

            item.textContent = message;
            list.appendChild(item);
        });

        errorElement.appendChild(list);

    } else {
        // Display a single error normally.
        errorElement.textContent = errors[0];
    }

    errorElement.classList.remove("d-none");
    successElement?.classList.add("d-none");
}


function clearMRZMessage() {
    const errorElement = document.getElementById("mutamer-mrz-error");
    const successElement = document.getElementById("mutamer-mrz-success");

    if (errorElement) {
        errorElement.replaceChildren();
        errorElement.classList.add("d-none");
    }

    successElement?.classList.add("d-none");
}


function clearPreviousMRZData() {
    if (!lastParsedMRZData) return;

    Object.entries(mrzFieldMapping).forEach(([field, elementId]) => {
        const input = document.getElementById(elementId);

        if (!input) return;

        const previousValue = lastParsedMRZData[field];

        if (
            previousValue !== undefined &&
            previousValue !== null &&
            input.value === String(previousValue)
        ) {
            input.value = "";
        }
    });

    lastParsedMRZData = null;
}


function fillMutamerFieldsFromMRZ(data) {
    Object.entries(mrzFieldMapping).forEach(([field, elementId]) => {
        const input = document.getElementById(elementId);

        if (!input || data[field] === undefined || data[field] === null) {
            return;
        }

        input.value = data[field];
    });

    lastParsedMRZData = { ...data };
}


// ==============================
// Existing Mutamer Warning
// ==============================

function getDuplicatePassportWarning() {
    let warning = document.getElementById("duplicate-passport-warning");

    if (warning) return warning;

    warning = document.createElement("div");
    warning.id = "duplicate-passport-warning";
    warning.className = "alert alert-warning d-none mt-3";

    const message = document.createElement("p");
    message.id = "duplicate-passport-message";
    message.className = "mb-2";

    const actions = document.createElement("div");
    actions.className = "d-flex gap-2";

    const updateButton = document.createElement("button");
    updateButton.type = "button";
    updateButton.className = "btn btn-warning btn-sm";
    updateButton.textContent = "Update";
    updateButton.addEventListener("click", handleExistingMutamerUpdate);

    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "btn btn-secondary btn-sm";
    cancelButton.textContent = "Cancel";
    cancelButton.addEventListener("click", handleExistingMutamerCancel);

    actions.append(updateButton, cancelButton);
    warning.append(message, actions);

    const successElement = document.getElementById("mutamer-mrz-success");

    if (successElement) {
        successElement.insertAdjacentElement("afterend", warning);
    }

    return warning;
}


function showDuplicatePassportWarning(existingMutamer) {
    existingMutamerFromMRZ = existingMutamer;

    const warning = getDuplicatePassportWarning();
    const message = document.getElementById("duplicate-passport-message");

    if (message) {
        message.textContent =
            `This passport already exists for ${existingMutamer.full_name}. ` +
            "Update his data from this MRZ?";
    }

    warning.classList.remove("d-none");
}


function hideDuplicatePassportWarning() {
    document.getElementById("duplicate-passport-warning")
        ?.classList.add("d-none");

    existingMutamerFromMRZ = null;
}


// ==============================
// Update Existing Mutamer from MRZ
// ==============================

async function handleExistingMutamerUpdate() {
    if (!existingMutamerFromMRZ) return;

    const warning = document.getElementById("duplicate-passport-warning");
    const updateButton = warning?.querySelector(".btn-warning");

    if (updateButton?.disabled) return;

    if (updateButton) {
        updateButton.disabled = true;
        updateButton.textContent = "Updating...";
    }

    try {
        const existingMutamer = await getMutamer(
            existingMutamerFromMRZ.id
        );

        setMRZLines(
            existingMutamer.mrz_line1 || existingMutamerFromMRZ.mrz_line1 || "",
            existingMutamer.mrz_line2 || existingMutamerFromMRZ.mrz_line2 || ""
        );

        const mutamerData = {
            full_name: document.getElementById("mutamer-full-name").value.trim(),
            surname: document.getElementById("mutamer-surname").value.trim(),
            given_names: document.getElementById("mutamer-given-names").value.trim(),
            passport_number: document.getElementById("mutamer-passport-number").value.trim(),
            nationality: document.getElementById("mutamer-nationality").value.trim(),
            date_of_birth: document.getElementById("mutamer-date-of-birth").value,
            sex: document.getElementById("mutamer-sex").value,
            issuing_country: document.getElementById("mutamer-issuing-country").value.trim(),
            passport_expiry_date:
                document.getElementById("mutamer-passport-expiry-date").value || null,
            personal_number:
                document.getElementById("mutamer-personal-number").value.trim(),

            mrz_line1: getMRZLine1(),
            mrz_line2: getMRZLine2(),
        };

        await patchMutamer(existingMutamer.id, mutamerData);

        showToast("Mutamer updated successfully.", "success");

        hideDuplicatePassportWarning();
        mutamerModal.hide();

        document.getElementById("mutamer-form").reset();
        resetMRZInputs();

        editingMutamerId = null;

        await loadMutamers(1);

    } catch (error) {
        console.error("Error updating existing Mutamer:", error);

        showToast(
            error.message || "Could not update Mutamer.",
            "error"
        );

    } finally {
        if (updateButton) {
            updateButton.disabled = false;
            updateButton.textContent = "Update";
        }
    }
}


function handleExistingMutamerCancel() {
    clearPreviousMRZData();
    hideDuplicatePassportWarning();
    resetMRZInputs();
}


// ==============================
// Parse MRZ
// ==============================

async function handleMRZParsing() {
    const line1 = getMRZLine1();
    const line2 = getMRZLine2();

    const currentRequestId = ++mrzRequestId;

    clearPreviousMRZData();
    clearMRZMessage();

    // Both MRZ lines must contain exactly 44 characters.
    if (line1.length !== 44 || line2.length !== 44) {
        return;
    }

    try {
        const data = await parseMutamerMRZ(line1, line2);

        if (
            currentRequestId !== mrzRequestId ||
            line1 !== getMRZLine1() ||
            line2 !== getMRZLine2()
        ) {
            return;
        }

        fillMutamerFieldsFromMRZ(data);

        if (data.existing_mutamer) {
            showDuplicatePassportWarning(data.existing_mutamer);
        } else {
            hideDuplicatePassportWarning();
        }

        const successElement = document.getElementById("mutamer-mrz-success");

        if (data.is_expired) {
            showMRZError(
                data.expiry_message || "This passport has expired."
            );
        } else {
            successElement?.classList.remove("d-none");
        }

    } catch (error) {
        if (currentRequestId !== mrzRequestId) return;

        console.error("MRZ parsing failed:", error);

        clearPreviousMRZData();
        hideDuplicatePassportWarning();

        const mrzErrors = error.data?.mrz;

        if (Array.isArray(mrzErrors)) {
            // Pass the array directly so every error is displayed separately.
            showMRZError(mrzErrors);

        } else if (typeof mrzErrors === "string") {
            showMRZError(mrzErrors);

        } else {
            showMRZError(
                error.message || "Could not read passport MRZ."
            );
        }
    }
}


function scheduleMRZParsing() {
    clearTimeout(mrzTimeout);

    mrzRequestId++;

    clearPreviousMRZData();
    clearMRZMessage();

    updateMRZCounters();

    const line1 = getMRZLine1();
    const line2 = getMRZLine2();

    // Do not send a request until both lines are exactly 44 characters.
    if (line1.length !== 44 || line2.length !== 44) {
        return;
    }

    mrzTimeout = setTimeout(() => {
        handleMRZParsing();
    }, 700);
}


// ==============================
// Handle Pasting Both MRZ Lines
// ==============================

function handleMRZLine1Paste(event) {
    const pastedText = event.clipboardData?.getData("text");

    if (!pastedText) return;

    const lines = pastedText
        .split(/\r?\n/)
        .map(line => line.replace(/\s/g, "").toUpperCase())
        .filter(Boolean);

    let line1 = "";
    let line2 = "";

    if (lines.length >= 2) {
        line1 = lines[0];
        line2 = lines[1];
    } else {
        const combined = lines[0] || "";

        if (combined.length > 44) {
            line1 = combined.slice(0, 44);
            line2 = combined.slice(44, 88);
        } else {
            return;
        }
    }

    event.preventDefault();

    document.getElementById("mutamer-mrz-line1").value = line1.slice(0, 44);
    document.getElementById("mutamer-mrz-line2").value = line2.slice(0, 44);

    scheduleMRZParsing();
}


// ==============================
// Initialize MRZ Inputs
// ==============================

function initializeMRZInputs() {
    const line1Input = document.getElementById("mutamer-mrz-line1");
    const line2Input = document.getElementById("mutamer-mrz-line2");

    if (!line1Input || !line2Input) return;

    line1Input.addEventListener("input", () => {
        line1Input.value = line1Input.value
            .replace(/\s/g, "")
            .toUpperCase();

        if (line1Input.value.length > 44) {
            const combined = line1Input.value;

            line1Input.value = combined.slice(0, 44);
            line2Input.value = combined.slice(44, 88);
        }

        scheduleMRZParsing();
    });

    line1Input.addEventListener("paste", handleMRZLine1Paste);

    line2Input.addEventListener("input", () => {
        line2Input.value = line2Input.value
            .replace(/\s/g, "")
            .toUpperCase();

        scheduleMRZParsing();
    });

    updateMRZCounters();
}


function resetMRZInputs() {
    clearTimeout(mrzTimeout);

    mrzRequestId++;
    lastParsedMRZData = null;

    const line1Input = document.getElementById("mutamer-mrz-line1");
    const line2Input = document.getElementById("mutamer-mrz-line2");

    if (line1Input) line1Input.value = "";
    if (line2Input) line2Input.value = "";

    updateMRZCounters();
    clearMRZMessage();
    hideDuplicatePassportWarning();
}


// ==============================
// Loading Skeleton
// ==============================

function showMutamersSkeleton(tableBody) {
    tableBody.textContent = "";

    for (let i = 0; i < 3; i++) {
        const row = document.createElement("tr");

        for (let j = 0; j < 8; j++) {
            const cell = document.createElement("td");
            const skeleton = document.createElement("span");
            const placeholder = document.createElement("span");

            skeleton.className = "placeholder-glow";
            placeholder.className = "placeholder col-8";

            skeleton.appendChild(placeholder);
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
// Passport Expiry Helpers
// ==============================

function isPassportExpiringSoon(expiryDate) {
    if (!expiryDate) return false;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const expiry = new Date(`${expiryDate}T00:00:00`);

    if (Number.isNaN(expiry.getTime())) return false;

    const sixMonthsFromNow = new Date(today);
    sixMonthsFromNow.setMonth(sixMonthsFromNow.getMonth() + 6);

    return expiry >= today && expiry <= sixMonthsFromNow;
}


// ==============================
// Load Nationalities Filter
// ==============================

async function loadMutamerNationalities() {
    const nationalityFilter = document.getElementById(
        "mutamer-nationality-filter"
    );

    if (!nationalityFilter) return;

    try {
        const nationalities = await getMutamerNationalities();

        nationalityFilter.innerHTML =
            '<option value="">All Nationalities</option>';

        nationalities.forEach(item => {
            const option = document.createElement("option");

            option.value = item.code;
            option.textContent = `${item.name} (${item.count})`;

            nationalityFilter.appendChild(option);
        });

    } catch (error) {
        console.error("Could not load nationalities:", error);
    }
}


// ==============================
// Passport Expiry Filter
// ==============================

function filterMutamersByExpiry(mutamers, expiry) {
    if (!expiry) return mutamers;

    const allowedValues = ["expired", "soon", "valid"];

    if (!allowedValues.includes(expiry)) {
        return mutamers;
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sixMonthsLater = new Date(today);
    sixMonthsLater.setMonth(sixMonthsLater.getMonth() + 6);

    return mutamers.filter(mutamer => {
        if (!mutamer.passport_expiry_date) return false;

        const passportExpiry = new Date(
            `${mutamer.passport_expiry_date}T00:00:00`
        );

        if (Number.isNaN(passportExpiry.getTime())) return false;

        if (expiry === "expired") {
            return passportExpiry < today;
        }

        if (expiry === "soon") {
            return passportExpiry >= today &&
                passportExpiry <= sixMonthsLater;
        }

        return passportExpiry > sixMonthsLater;
    });
}


// ==============================
// Age Badge
// ==============================

function createAgeBadge(ageGroup) {
    if (ageGroup === "child") {
        const badge = document.createElement("span");
        badge.className = "badge bg-primary ms-2";
        badge.textContent = "Child";
        return badge;
    }

    if (ageGroup === "senior") {
        const badge = document.createElement("span");
        badge.className = "badge ms-2";
        badge.style.backgroundColor = "#6f42c1";
        badge.textContent = "Senior";
        return badge;
    }

    return null;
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

    if (errorMessage) errorMessage.textContent = "";
    errorElement?.classList.add("d-none");
    emptyElement?.classList.add("d-none");

    const search =
        document.getElementById("mutamer-search")?.value.trim() || "";

    const hasImage =
        document.getElementById("mutamer-image-filter")?.value || "";

    const nationality =
        document.getElementById("mutamer-nationality-filter")?.value || "";

    const expiryFilter = document.getElementById("mutamer-expiry-filter");
    const urlParams = new URLSearchParams(window.location.search);

    const allowedExpiryValues = ["expired", "soon", "valid"];

    const selectedExpiry = expiryFilter?.value?.trim().toLowerCase() || "";
    const urlExpiry = urlParams.get("expiry")?.trim().toLowerCase() || "";

    const expiry = allowedExpiryValues.includes(selectedExpiry)
        ? selectedExpiry
        : allowedExpiryValues.includes(urlExpiry)
            ? urlExpiry
            : "";

    const params = {
        search: search,
        has_image: hasImage,
        expiry: expiry,
        nationality: nationality,
        page: page,
    };

    showMutamersSkeleton(tableBody);

    try {
        const response = await getMutamers(params);

        const mutamers = filterMutamersByExpiry(
            response.results || [],
            expiry
        );

        tableBody.textContent = "";

        if (mutamers.length === 0) {
            emptyElement?.classList.remove("d-none");
        }

        mutamers.forEach(mutamer => {
            const row = document.createElement("tr");

            const values = [
                mutamer.id,
                null,
                mutamer.passport_number,
                mutamer.nationality_name || mutamer.nationality,
                mutamer.date_of_birth,
            ];

            values.forEach((value, index) => {
                const cell = document.createElement("td");

                if (index === 1) {
                    cell.textContent = mutamer.full_name || "-";

                    const ageBadge = createAgeBadge(mutamer.age_group);

                    if (ageBadge) {
                        cell.appendChild(document.createTextNode(" "));
                        cell.appendChild(ageBadge);
                    }

                } else {
                    cell.textContent = value ?? "-";
                }

                row.appendChild(cell);
            });

            const expiryCell = document.createElement("td");
            const expiryDate = mutamer.passport_expiry_date;

            expiryCell.textContent = expiryDate || "-";

            if (isPassportExpiringSoon(expiryDate)) {
                const badge = document.createElement("span");

                badge.className = "badge bg-warning text-dark ms-2";
                badge.textContent = "Expiring soon";

                expiryCell.appendChild(document.createTextNode(" "));
                expiryCell.appendChild(badge);
            }

            row.appendChild(expiryCell);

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

            // Edit button
            const editButton = document.createElement("button");

            editButton.type = "button";
            editButton.className = "btn btn-sm btn-outline-primary me-2";
            editButton.textContent = "Edit";
            editButton.dataset.action = "edit";
            editButton.dataset.mutamerId = mutamer.id;

            actionsCell.appendChild(editButton);

            // Upload Passport Photo button
            const uploadButton = document.createElement("button");

            uploadButton.type = "button";
            uploadButton.className = "btn btn-sm btn-outline-success me-2";
            uploadButton.textContent = "Upload Photo";
            uploadButton.dataset.action = "upload";
            uploadButton.dataset.mutamerId = mutamer.id;

            actionsCell.appendChild(uploadButton);

            // Delete button (Admin only)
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

        if (expiry) {
            updateMutamersPagination({
                count: mutamers.length,
                current_page: 1,
                num_pages: mutamers.length > 0 ? 1 : 0,
                previous: null,
                next: null,
            });
        } else {
            updateMutamersPagination(response);
        }

    } catch (error) {
        console.error("Error loading Mutamers:", error);

        tableBody.textContent = "";

        if (errorMessage) {
            errorMessage.textContent =
                error.message || "Failed to load Mutamers. Please try again.";
        }

        errorElement?.classList.remove("d-none");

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

    if (info) {
        info.textContent = totalCount > 0
            ? `Page ${currentPage} of ${totalPages} (${totalCount} Mutamers)`
            : "No results";
    }

    if (previousButton) previousButton.disabled = !response.previous;
    if (nextButton) nextButton.disabled = !response.next;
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
    resetMRZInputs();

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
        resetMRZInputs();

        const mutamer = await getMutamer(mutamerId);

        editingMutamerId = mutamerId;

        document.getElementById("mutamer-full-name").value =
            mutamer.full_name || "";

        document.getElementById("mutamer-surname").value =
            mutamer.surname || "";

        document.getElementById("mutamer-given-names").value =
            mutamer.given_names || "";

        document.getElementById("mutamer-passport-number").value =
            mutamer.passport_number || "";

        document.getElementById("mutamer-nationality").value =
            mutamer.nationality || "";

        document.getElementById("mutamer-date-of-birth").value =
            mutamer.date_of_birth || "";

        document.getElementById("mutamer-sex").value =
            mutamer.sex || "";

        document.getElementById("mutamer-issuing-country").value =
            mutamer.issuing_country || "";

        document.getElementById("mutamer-passport-expiry-date").value =
            mutamer.passport_expiry_date || "";

        document.getElementById("mutamer-personal-number").value =
            mutamer.personal_number || "";

        setMRZLines(
            mutamer.mrz_line1 || "",
            mutamer.mrz_line2 || ""
        );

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

    if (saveButton.disabled) return;

    clearMutamerErrors();

    const mutamerData = {
        full_name: document.getElementById("mutamer-full-name").value.trim(),
        surname: document.getElementById("mutamer-surname").value.trim(),
        given_names: document.getElementById("mutamer-given-names").value.trim(),
        passport_number: document.getElementById("mutamer-passport-number").value.trim(),
        nationality: document.getElementById("mutamer-nationality").value.trim(),
        date_of_birth: document.getElementById("mutamer-date-of-birth").value,
        sex: document.getElementById("mutamer-sex").value,
        issuing_country: document.getElementById("mutamer-issuing-country").value.trim(),
        passport_expiry_date:
            document.getElementById("mutamer-passport-expiry-date").value || null,
        personal_number:
            document.getElementById("mutamer-personal-number").value.trim(),
    };

    const line1 = getMRZLine1();
    const line2 = getMRZLine2();

    if (line1 || line2) {
        mutamerData.mrz_line1 = line1;
        mutamerData.mrz_line2 = line2;
    }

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
        resetMRZInputs();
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
        saveButton.textContent = originalButtonText;
    }
}


// ==============================
// Upload Passport Image
// ==============================

async function handlePassportImageUpload(mutamerId, button) {
    const fileInput = document.createElement("input");

    fileInput.type = "file";
    fileInput.accept = ".jpg,.jpeg,.png,image/jpeg,image/png";

    fileInput.addEventListener("change", async () => {
        const imageFile = fileInput.files[0];

        if (!imageFile) return;

        if (!["image/jpeg", "image/png"].includes(imageFile.type)) {
            showToast("Please select a JPG or PNG image.", "error");
            return;
        }

        if (imageFile.size > 2 * 1024 * 1024) {
            showToast("Image size must not exceed 2 MB.", "error");
            return;
        }

        const originalText = button.textContent;

        button.disabled = true;
        button.textContent = "Uploading...";

        try {
            await uploadPassportImage(mutamerId, imageFile);

            showToast(
                "Passport image uploaded successfully.",
                "success"
            );

            await loadMutamers(currentMutamerPage);

        } catch (error) {
            console.error("Error uploading passport image:", error);

            showToast(
                error.message || "Could not upload passport image.",
                "error"
            );

        } finally {
            button.disabled = false;
            button.textContent = originalText;
        }
    });

    fileInput.click();
}


// ==============================
// Handle Mutamers Table Actions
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

    if (action === "upload") {
        if (button.disabled) return;

        await handlePassportImageUpload(mutamerId, button);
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

    const nationalityFilter = document.getElementById(
        "mutamer-nationality-filter"
    );

    const expiryFilter = document.getElementById(
        "mutamer-expiry-filter"
    );

    const addButton = document.getElementById("add-mutamer-button");
    const modalElement = document.getElementById("mutamer-modal");
    const form = document.getElementById("mutamer-form");
    const tableBody = document.getElementById("mutamers-table-body");

    if (!tableBody) return;

    if (modalElement) {
        mutamerModal = new bootstrap.Modal(modalElement);
    }

    initializeMRZInputs();

    const urlParams = new URLSearchParams(window.location.search);
    const expiryFromUrl = urlParams.get("expiry")?.trim().toLowerCase() || "";

    const allowedExpiryValues = ["expired", "soon", "valid"];

    if (
        expiryFilter &&
        allowedExpiryValues.includes(expiryFromUrl)
    ) {
        expiryFilter.value = expiryFromUrl;
    }

    try {
        await loadMutamersUser();
        await loadMutamerNationalities();
        await loadMutamers(1);

    } catch (error) {
        console.error("Could not initialize Mutamers page:", error);

        const errorElement = document.getElementById("mutamers-error");
        const errorMessage = document.getElementById("mutamers-error-message");

        if (errorMessage) {
            errorMessage.textContent =
                error.message || "Could not initialize the page. Please try again.";
        }

        errorElement?.classList.remove("d-none");
    }

    let searchTimeout;

    if (searchInput) {
        searchInput.addEventListener("input", () => {
            clearTimeout(searchTimeout);

            searchTimeout = setTimeout(() => {
                loadMutamers(1);
            }, 300);
        });
    }

    imageFilter?.addEventListener("change", () => {
        loadMutamers(1);
    });

    nationalityFilter?.addEventListener("change", () => {
        loadMutamers(1);
    });

    expiryFilter?.addEventListener("change", () => {
        loadMutamers(1);
    });

    if (addButton && mutamerModal) {
        addButton.addEventListener("click", openAddMutamerModal);
    }

    form?.addEventListener("submit", handleMutamerFormSubmit);

    tableBody.addEventListener("click", handleMutamerTableClick);

    document.getElementById("retry-mutamers-button")
        ?.addEventListener("click", () => {
            loadMutamers(currentMutamerPage);
        });

    document.getElementById("empty-add-mutamer-button")
        ?.addEventListener("click", openAddMutamerModal);

    document.getElementById("mutamers-previous-button")
        ?.addEventListener("click", () => {
            if (currentMutamerPage > 1) {
                loadMutamers(currentMutamerPage - 1);
            }
        });

    document.getElementById("mutamers-next-button")
        ?.addEventListener("click", () => {
            loadMutamers(currentMutamerPage + 1);
        });

    modalElement?.addEventListener("hidden.bs.modal", () => {
        clearMutamerErrors();
    });
});
