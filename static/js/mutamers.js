
 // Get all Mutamers
async function getMutamers(params = {}) {
    const query = new URLSearchParams(params).toString();
    const endpoint = query ? `mutamers/?${query}` : "mutamers/";

    return await apiRequest(endpoint);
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
