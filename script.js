
// BOHOL RC GUMZ - Main JavaScript

document.addEventListener("DOMContentLoaded", function () {

    // MOBILE NAVIGATION MENU
    const menuBtn = document.getElementById("menuBtn");
    const navLinks = document.getElementById("navLinks");

    if (menuBtn && navLinks) {

        menuBtn.addEventListener("click", function () {
            const isOpen = navLinks.classList.toggle("active");

            menuBtn.setAttribute("aria-expanded", isOpen);
            menuBtn.textContent = isOpen ? "✕" : "☰";
        });

        // Close menu after clicking a navigation link
        const links = navLinks.querySelectorAll("a");

        links.forEach(function (link) {
            link.addEventListener("click", function () {
                navLinks.classList.remove("active");
                menuBtn.setAttribute("aria-expanded", "false");
                menuBtn.textContent = "☰";
            });
        });

        // Close menu when clicking outside
        document.addEventListener("click", function (event) {
            const clickedInsideMenu = navLinks.contains(event.target);
            const clickedMenuButton = menuBtn.contains(event.target);

            if (!clickedInsideMenu && !clickedMenuButton) {
                navLinks.classList.remove("active");
                menuBtn.setAttribute("aria-expanded", "false");
                menuBtn.textContent = "☰";
            }
        });
    }

});
