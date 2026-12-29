
// ==============================
// Mutamers API
// ==============================

// Get Mutamers with search, filters, and pagination
async function getMutamers(params = {}) {
    const queryParams = new URLSearchParams();

    if (params.search) {
        queryParams.set("search", params.search);
    }

    if (params.has_image !== undefined && params.has_image !== "") {
        queryParams.set("has_image", params.has_image);
    }

    if (params.page) {
        queryParams.set("page", params.page);
    }

    if (params.nationality) {
        queryParams.set("nationality", params.nationality);
    }

    // Passport expiry filter - Task 14 Part 8
    if (params.expiry) {
        queryParams.set("expiry", params.expiry);
    }

    if (params.group) {
        queryParams.set("group", params.group);
    }

    const query = queryParams.toString();

    const endpoint = query
        ? `mutamers/?${query}`
        : "mutamers/";

    return await apiRequest(endpoint);
}


// Get available nationalities for the current user
async function getMutamerNationalities() {
    return await apiRequest("mutamers/nationalities/");
}


// Get one Mutamer
async function getMutamer(mutamerId) {
    return await apiRequest(`mutamers/${mutamerId}/`);
}


// Create a new Mutamer
async function createMutamer(mutamerData) {
    return await apiRequest("mutamers/", {
        method: "POST",
        body: JSON.stringify(mutamerData),
    });
}


// Parse passport MRZ lines
async function parseMutamerMRZ(line1, line2) {
    return await apiRequest("mutamers/parse-mrz/", {
        method: "POST",
        body: JSON.stringify({
            line1: line1,
            line2: line2,
        }),
    });
}


// Update a Mutamer (full update)
async function updateMutamer(mutamerId, mutamerData) {
    return await apiRequest(`mutamers/${mutamerId}/`, {
        method: "PUT",
        body: JSON.stringify(mutamerData),
    });
}


// Partially update a Mutamer
async function patchMutamer(mutamerId, mutamerData) {
    return await apiRequest(`mutamers/${mutamerId}/`, {
        method: "PATCH",
        body: JSON.stringify(mutamerData),
    });
}


// Update an existing Mutamer using MRZ data
async function updateExistingMutamerFromMRZ(existingMutamer, mrzData) {
    if (!existingMutamer || !existingMutamer.id) {
        throw new Error("Existing Mutamer information is missing.");
    }

    const {
        existing_mutamer,
        is_expired,
        expiry_message,
        ...mutamerData
    } = mrzData;

    return await patchMutamer(existingMutamer.id, mutamerData);
}


// Delete a Mutamer
async function deleteMutamer(mutamerId) {
    return await apiRequest(`mutamers/${mutamerId}/`, {
        method: "DELETE",
    });
}


// Upload passport image
async function uploadPassportImage(mutamerId, imageFile) {
    if (!imageFile) {
        throw new Error("Please select a passport image.");
    }

    const formData = new FormData();
    formData.append("passport_image", imageFile);

    return await apiRequest(
        `mutamers/${mutamerId}/upload-passport/`,
        {
            method: "POST",
            body: formData,
        }
    );
}
