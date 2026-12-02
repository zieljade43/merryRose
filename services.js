
import { db } from "./firebase.js";

import {
    collection,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const serviceGrid = document.getElementById("serviceGrid");

// Listen for changes in the Firebase products collection
onSnapshot(collection(db, "products"), (snapshot) => {

    serviceGrid.innerHTML = "";

    if (snapshot.empty) {
        serviceGrid.innerHTML = `
            <div class="empty-message">
                <h3>No Rental Services Available Yet</h3>
                <p>Please check again soon!</p>
            </div>
        `;
        return;
    }

    snapshot.forEach((documentSnapshot) => {

        const product = documentSnapshot.data();

        const name = escapeHTML(product.name || "Rental Service");
        const type = escapeHTML(product.type || "Rental");
        const description = escapeHTML(
            product.description || "Contact us for more information."
        );

        const imageUrl = safeImageURL(product.imageUrl);
        const price = product.price !== undefined && product.price !== null
            ? "₱" + Number(product.price).toLocaleString("en-PH")
            : "Contact for price";

        const card = document.createElement("div");

        card.className = "service-card";

        card.innerHTML = `
            <img
                src="${imageUrl}"
                alt="${name}"
                onerror="this.src='https://placehold.co/600x400/eaf8fc/164863?text=Rental+Service'"
            >

            <div class="service-info">

                <span class="service-type">${type}</span>

                <h3>${name}</h3>

                <p>${description}</p>

                <div class="service-price">
                    ${price}
                </div>

                <a href="booking.html" class="service-button">
                    Book Now
                </a>

            </div>
        `;

        serviceGrid.appendChild(card);

    });

}, (error) => {

    console.error("Firebase error:", error);

    serviceGrid.innerHTML = `
        <div class="empty-message">
            <h3>Unable to Load Services</h3>
            <p>Please check your Firebase configuration and internet connection.</p>
        </div>
    `;

});

// Prevent HTML injection in text fields
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

// Only allow secure image URLs
function safeImageURL(value) {
    try {
        const url = new URL(value);

        if (url.protocol === "https:") {
            return url.href;
        }
    } catch (error) {
        console.warn("Invalid product image URL");
    }

    return "https://placehold.co/600x400/eaf8fc/164863?text=Rental+Service";
}
