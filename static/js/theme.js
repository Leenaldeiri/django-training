
document.addEventListener("DOMContentLoaded", () => {
    const themeButton = document.getElementById("theme-toggle");

    if (!themeButton) return;

    // Read the saved theme
    let currentTheme =
        localStorage.getItem("mini-masar-theme") || "light";

    // Apply the saved theme
    applyTheme(currentTheme);

    // Toggle between light and dark
    themeButton.addEventListener("click", () => {
        currentTheme = currentTheme === "light" ? "dark" : "light";

        applyTheme(currentTheme);

        // Save the selected theme
        localStorage.setItem("mini-masar-theme", currentTheme);
    });

    function applyTheme(theme) {
        document.documentElement.setAttribute("data-bs-theme", theme);

        if (theme === "dark") {
            themeButton.textContent = "☀️ Light Mode";
            themeButton.setAttribute(
                "aria-label",
                "Switch to light mode"
            );
            themeButton.setAttribute("aria-pressed", "true");
        } else {
            themeButton.textContent = "🌙 Dark Mode";
            themeButton.setAttribute(
                "aria-label",
                "Switch to dark mode"
            );
            themeButton.setAttribute("aria-pressed", "false");
        }
    }
});
