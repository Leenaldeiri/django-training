
// Show a toast notification
function showToast(message, type = "success") {
    const container = document.getElementById("toast-container");

    if (!container) return;

    const toastElement = document.createElement("div");

    const toastType = type === "error" ? "danger" : "success";

    toastElement.className =
        `toast align-items-center text-bg-${toastType} border-0`;

    toastElement.setAttribute("role", "alert");
    toastElement.setAttribute("aria-live", "assertive");
    toastElement.setAttribute("aria-atomic", "true");

    toastElement.innerHTML = `
        <div class="d-flex">
            <div class="toast-body"></div>

            <button
                type="button"
                class="btn-close btn-close-white me-2 m-auto"
                data-bs-dismiss="toast"
                aria-label="Close"
            ></button>
        </div>
    `;

    // Add the message safely
    toastElement.querySelector(".toast-body").textContent = message;

    container.appendChild(toastElement);

    const toast = new bootstrap.Toast(toastElement, {
        delay: 4000,
        autohide: true
    });

    toast.show();

    toastElement.addEventListener("hidden.bs.toast", () => {
        toastElement.remove();
    });
}
