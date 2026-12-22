
// Get all groups
async function getGroups() {
    return await apiRequest("groups/");
}


// Get one group
async function getGroup(groupId) {
    return await apiRequest(`groups/${groupId}/`);
}


// Create a new group
async function createGroup(groupData) {
    return await apiRequest("groups/", {
        method: "POST",
        body: JSON.stringify(groupData),
    });
}


// Update a group (full update)
async function updateGroup(groupId, groupData) {
    return await apiRequest(`groups/${groupId}/`, {
        method: "PUT",
        body: JSON.stringify(groupData),
    });
}


// Partially update a group
async function patchGroup(groupId, groupData) {
    return await apiRequest(`groups/${groupId}/`, {
        method: "PATCH",
        body: JSON.stringify(groupData),
    });
}


// Delete a group
async function deleteGroup(groupId) {
    return await apiRequest(`groups/${groupId}/`, {
        method: "DELETE",
    });
}
