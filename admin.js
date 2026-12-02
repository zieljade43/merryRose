
import { auth, db, storage } from "./firebase.js";

import {
    signInWithEmailAndPassword,
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
    collection,
    addDoc,
    getDocs,
    updateDoc,
    deleteDoc,
    doc,
    onSnapshot,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

import {
    ref,
    uploadBytes,
    getDownloadURL,
    deleteObject
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";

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
let editingImagePath = null;
let currentUser = null;

// IMAGE PLACEHOLDER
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

// IMAGE PREVIEW
imageInput.addEventListener("change", () => {

    const file = imageInput.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
        alert("Please select an image file.");
        imageInput.value = "";
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        alert("Image must not exceed 5 MB.");
        imageInput.value = "";
        return;
    }

    imagePreview.src = URL.createObjectURL(file);

});

// LOAD PRODUCTS FROM FIREBASE
function loadProducts() {

    onSnapshot(collection(db, "products"), (snapshot) => {

        products = [];

        snapshot.forEach((item) => {

            products.push({
                id: item.id,
                ...item.data()
            });

        });

        displayProducts();
        updateStatistics();

    }, (error) => {

        console.error(error);

        productTableBody.innerHTML = `
            <tr>
                <td colspan="5">
                    Unable to load products. Check Firebase rules.
                </td>
            </tr>
        `;

    });

}

// DISPLAY PRODUCTS
function displayProducts() {

    productTableBody.innerHTML = "";

    if (products.length === 0) {

        productTableBody.innerHTML = `
            <tr>
                <td colspan="5">
                    No services added yet.
                </td>
            </tr>
        `;

        return;

    }

    products.forEach((product) => {

        const row = document.createElement("tr");

        const image = document.createElement("img");
        image.src = product.imageUrl || placeholderImage;
        image.alt = product.name || "Rental service";

        const nameCell = document.createElement("td");
        nameCell.textContent = product.name || "";

        const typeCell = document.createElement("td");
        typeCell.textContent = product.type || "";

        const priceCell = document.createElement("td");
        priceCell.textContent = product.price || "";

        const imageCell = document.createElement("td");
        imageCell.appendChild(image);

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
        product => product.type === "Boat Rental"
    ).length;

    totalCars.textContent = products.filter(
        product => product.type === "Car Rental"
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
    const description = document.getElementById("productDescription").value.trim();
    const price = document.getElementById("productPrice").value.trim();

    const imageFile = imageInput.files[0];

    if (!name || !type || !description || !price) {
        alert("Please complete all required fields.");
        return;
    }

    if (imageFile && (
        !imageFile.type.startsWith("image/") ||
        imageFile.size > 5 * 1024 * 1024
    )) {
        alert("Choose an image file that is no larger than 5 MB.");
        return;
    }

    saveProductButton.disabled = true;
    saveProductButton.textContent = "Saving...";

    try {

        let imageUrl = editingProductId
            ? products.find(p => p.id === editingProductId)?.imageUrl || ""
            : "";

        let imagePath = editingProductId ? editingImagePath : null;

        // UPLOAD NEW IMAGE
        if (imageFile) {

            const safeFileName = imageFile.name.replace(
                /[^a-zA-Z0-9._-]/g,
                "_"
            );

            const newImagePath =
                `products/${currentUser.uid}/${Date.now()}_${safeFileName}`;

            const imageReference = ref(storage, newImagePath);

            await uploadBytes(imageReference, imageFile);

            imageUrl = await getDownloadURL(imageReference);
            imagePath = newImagePath;

            // DELETE OLD IMAGE AFTER SUCCESSFUL NEW UPLOAD
            if (editingProductId && editingImagePath) {

                try {
                    await deleteObject(ref(storage, editingImagePath));
                } catch (error) {
                    console.warn("Old image could not be deleted:", error);
                }

            }

        }

        const productData = {
            name,
            type,
            description,
            price,
            imageUrl,
            imagePath,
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
        editingImagePath = null;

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
    editingImagePath = product.imagePath || null;

    document.getElementById("formTitle").textContent =
        "Edit Rental Service";

    document.getElementById("productName").value =
        product.name || "";

    document.getElementById("productType").value =
        product.type || "";

    document.getElementById("productDescription").value =
        product.description || "";

    document.getElementById("productPrice").value =
        product.price || "";

    imageInput.value = "";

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

        if (product.imagePath) {

            try {
                await deleteObject(ref(storage, product.imagePath));
            } catch (error) {
                console.warn("Product image could not be deleted:", error);
            }

        }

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
    editingImagePath = null;

    imagePreview.src = placeholderImage;

    productMessage.textContent = "";

    document.getElementById("formTitle").textContent =
        "Add New Service";

    saveProductButton.textContent = "Save Service";
    saveProductButton.disabled = false;

    productFormCard.hidden = true;

}

