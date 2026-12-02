
import { auth, db } from "./firebase.js";

import {
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
    collection,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    onSnapshot,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

// ELEMENTS
const loginSection = document.getElementById("loginSection");
const dashboardSection = document.getElementById("dashboardSection");

const loginForm = document.getElementById("loginForm");
const loginMessage = document.getElementById("loginMessage");
const logoutButton = document.getElementById("logoutButton");

const productForm = document.getElementById("productForm");
const productFormCard = document.getElementById("productFormCard");

const addProductButton = document.getElementById("addProductButton");
const closeFormButton = document.getElementById("closeFormButton");
const cancelButton = document.getElementById("cancelButton");

const productTableBody = document.getElementById("productTableBody");
const productMessage = document.getElementById("productMessage");

const imageInput = document.getElementById("productImage");
const imagePreview = document.getElementById("imagePreview");

const totalProducts = document.getElementById("totalProducts");
const totalBoats = document.getElementById("totalBoats");
const totalCars = document.getElementById("totalCars");

const saveProductButton = document.getElementById("saveProductButton");

let products = [];
let editingProductId = null;
let currentUser = null;
let unsubscribeProducts = null;

const placeholderImage =
    "https://placehold.co/300x200/eaf8fc/164863?text=Rental+Service";

// LOGIN
loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    loginMessage.textContent = "Logging in...";

    try {
        await signInWithEmailAndPassword(auth, email, password);
        loginMessage.textContent = "";
    } catch (error) {
        console.error(error);
        loginMessage.textContent =
            "Login failed. Please check your email and password.";
    }
});

// CHECK LOGIN STATUS
onAuthStateChanged(auth, (user) => {
    if (user) {
        currentUser = user;

        loginSection.hidden = true;
        dashboardSection.hidden = false;

        loadProducts();
    } else {
        currentUser = null;

        if (unsubscribeProducts) {
            unsubscribeProducts();
            unsubscribeProducts = null;
        }

        loginSection.hidden = false;
        dashboardSection.hidden = true;
    }
});

// LOGOUT
logoutButton.addEventListener("click", async () => {
    const confirmLogout = confirm("Are you sure you want to log out?");

    if (confirmLogout) {
        try {
            await signOut(auth);
            window.location.reload();
        } catch (error) {
            console.error(error);
            alert("Unable to log out. Please try again.");
        }
    }
});

// OPEN PRODUCT FORM
addProductButton.addEventListener("click", () => {
    resetProductForm();

    document.getElementById("formTitle").textContent =
        "Add New Service";

    productFormCard.hidden = false;

    productFormCard.scrollIntoView({
        behavior: "smooth"
    });
});

// CLOSE PRODUCT FORM
closeFormButton.addEventListener("click", resetProductForm);
cancelButton.addEventListener("click", resetProductForm);

// IMAGE URL PREVIEW
imageInput.addEventListener("input", () => {
    const imageUrl = imageInput.value.trim();

    imagePreview.src = imageUrl || placeholderImage;
});

imagePreview.addEventListener("error", () => {
    imagePreview.src = placeholderImage;
});

// LOAD PRODUCTS FROM FIREBASE
function loadProducts() {
    if (unsubscribeProducts) {
        unsubscribeProducts();
    }

    unsubscribeProducts = onSnapshot(
        collection(db, "products"),
        (snapshot) => {
            products = [];

            snapshot.forEach((item) => {
                products.push({
                    id: item.id,
                    ...item.data()
                });
            });

            displayProducts();
            updateStatistics();
        },
        (error) => {
            console.error(error);

            productTableBody.innerHTML = `
                <tr>
                    <td colspan="5">
                        Unable to load products. Check Firebase rules.
                    </td>
                </tr>
            `;
        }
    );
}

// DISPLAY PRODUCTS
function displayProducts() {
    productTableBody.innerHTML = "";

    if (products.length === 0) {
        productTableBody.innerHTML = `
            <tr>
                <td colspan="5">No services added yet.</td>
            </tr>
        `;
        return;
    }

    products.forEach((product) => {
        const row = document.createElement("tr");

        const image = document.createElement("img");
        image.src = product.imageUrl || placeholderImage;
        image.alt = product.name || "Rental service";
        image.onerror = () => {
            image.src = placeholderImage;
        };

        const imageCell = document.createElement("td");
        imageCell.appendChild(image);

        const nameCell = document.createElement("td");
        nameCell.textContent = product.name || "";

        const typeCell = document.createElement("td");
        typeCell.textContent = product.type || "";

        const priceCell = document.createElement("td");
        priceCell.textContent = `₱${Number(product.price || 0).toLocaleString()}`;

        const actionCell = document.createElement("td");

        const editButton = document.createElement("button");
        editButton.textContent = "Edit";
        editButton.className = "edit-button";
        editButton.addEventListener("click", () => {
            editProduct(product.id);
        });

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.className = "delete-button";
        deleteButton.addEventListener("click", () => {
            deleteProduct(product.id);
        });

        actionCell.append(editButton, deleteButton);

        row.append(
            imageCell,
            nameCell,
            typeCell,
            priceCell,
            actionCell
        );

        productTableBody.appendChild(row);
    });
}

// UPDATE STATISTICS
function updateStatistics() {
    totalProducts.textContent = products.length;

    totalBoats.textContent = products.filter(
        product => (product.type || "").toLowerCase().includes("boat")
    ).length;

    totalCars.textContent = products.filter(
        product => (product.type || "").toLowerCase().includes("car")
    ).length;
}

// ADD OR UPDATE PRODUCT
productForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!currentUser) {
        alert("Please log in first.");
        return;
    }

    const name = document.getElementById("productName").value.trim();
    const type = document.getElementById("productType").value;
    const description =
        document.getElementById("productDescription").value.trim();

    const priceValue =
        document.getElementById("productPrice").value.trim();

    const imageUrl = imageInput.value.trim();

    const price = Number(priceValue);

    if (!name || !type || !description || !priceValue) {
        alert("Please complete all required fields.");
        return;
    }

    if (!Number.isFinite(price) || price < 0) {
        alert("Please enter a valid price.");
        return;
    }

    if (imageUrl) {
        try {
            const parsedUrl = new URL(imageUrl);

            if (!["http:", "https:"].includes(parsedUrl.protocol)) {
                throw new Error("Invalid image URL");
            }
        } catch (error) {
            alert("Please enter a valid image URL starting with https://");
            return;
        }
    }

    saveProductButton.disabled = true;
    saveProductButton.textContent = "Saving...";

    try {
        const productData = {
            name,
            type,
            description,
            price,
            imageUrl,
            updatedAt: serverTimestamp()
        };

        if (editingProductId) {
            await updateDoc(
                doc(db, "products", editingProductId),
                productData
            );

            productMessage.textContent =
                "Service updated successfully!";
        } else {
            await addDoc(
                collection(db, "products"),
                {
                    ...productData,
                    createdAt: serverTimestamp()
                }
            );

            productMessage.textContent =
                "New service added successfully!";
        }

        productForm.reset();
        imagePreview.src = placeholderImage;
        editingProductId = null;

        setTimeout(() => {
            resetProductForm();
        }, 1000);

    } catch (error) {
        console.error(error);

        productMessage.textContent =
            "Unable to save service. Check Firebase setup and permissions.";

    } finally {
        saveProductButton.disabled = false;
        saveProductButton.textContent = "Save Service";
    }
});

// EDIT PRODUCT
function editProduct(id) {
    const product = products.find(item => item.id === id);

    if (!product) return;

    editingProductId = id;

    document.getElementById("formTitle").textContent =
        "Edit Rental Service";

    document.getElementById("productName").value =
        product.name || "";

    document.getElementById("productType").value =
        product.type || "";

    document.getElementById("productDescription").value =
        product.description || "";

    document.getElementById("productPrice").value =
        product.price ?? "";

    imageInput.value = product.imageUrl || "";
    imagePreview.src = product.imageUrl || placeholderImage;

    productMessage.textContent = "";

    productFormCard.hidden = false;

    productFormCard.scrollIntoView({
        behavior: "smooth"
    });
}

// DELETE PRODUCT
async function deleteProduct(id) {
    const product = products.find(item => item.id === id);

    if (!product) return;

    const confirmDelete = confirm(
        `Delete "${product.name}"? This action cannot be undone.`
    );

    if (!confirmDelete) return;

    try {
        await deleteDoc(doc(db, "products", id));
        alert("Service deleted successfully!");
    } catch (error) {
        console.error(error);
        alert("Unable to delete service. Please check Firebase permissions.");
    }
}

// RESET FORM
function resetProductForm() {
    productForm.reset();

    editingProductId = null;
    imagePreview.src = placeholderImage;

    productMessage.textContent = "";

    document.getElementById("formTitle").textContent =
        "Add New Service";

    saveProductButton.textContent = "Save Service";
    saveProductButton.disabled = false;

    productFormCard.hidden = true;
}
