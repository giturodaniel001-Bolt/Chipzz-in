let menuItems = [];
const categories = ["All favourites", "Drinks & Krushers", "Streetwise & Chicken Meals", "Box Meals", "Burgers & Wraps"];
const cart = new Map();
let activeCategory = "All favourites";

const categoryList = document.querySelector("#category-list");
const menuGrid = document.querySelector("#menu-grid");
const menuStatus = document.querySelector("#menu-status");
const cartDrawer = document.querySelector("#cart-drawer");
const drawerBackdrop = document.querySelector("#drawer-backdrop");
const checkoutDialog = document.querySelector("#checkout-dialog");
const confirmationDialog = document.querySelector("#confirmation-dialog");

function formatPrice(amount) {
    return `KSh ${amount.toLocaleString("en-KE")}`;
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function renderCategories() {
    categoryList.innerHTML = categories.map((category) => `
        <button class="category-button${category === activeCategory ? " active" : ""}"
            type="button" aria-pressed="${category === activeCategory}" data-category="${category}">
            ${category}
        </button>
    `).join("");
}

function renderMenu() {
    const items = activeCategory === "All favourites"
        ? menuItems
        : menuItems.filter((item) => item.category === activeCategory);

    menuGrid.innerHTML = items.map((item) => `
        <article class="menu-card">
            <div class="menu-card-image">
                <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" loading="lazy">
                <span class="category-tag">${escapeHtml(item.category)}</span>
            </div>
            <div class="menu-card-info">
                <h3>${escapeHtml(item.name)}</h3>
                <p>${escapeHtml(item.description)}</p>
                <div class="menu-card-bottom">
                    <span class="menu-price">${formatPrice(item.price)}</span>
                    <button class="add-button" type="button" data-add="${escapeHtml(item.id)}" aria-label="Add ${escapeHtml(item.name)} to your order">+</button>
                </div>
            </div>
        </article>
    `).join("");
    menuStatus.textContent = items.length ? "" : "No menu items are available in this category right now.";
}

function cartTotal() {
    return [...cart.entries()].reduce((total, [id, quantity]) => {
        const item = menuItems.find((menuItem) => menuItem.id === id);
        return total + item.price * quantity;
    }, 0);
}

function renderCart() {
    const entries = [...cart.entries()];
    const count = entries.reduce((sum, [, quantity]) => sum + quantity, 0);
    const isEmpty = count === 0;
    document.querySelector("#cart-count").textContent = count;
    document.querySelector("#cart-empty").hidden = !isEmpty;
    document.querySelector("#cart-footer").hidden = isEmpty;
    document.querySelector("#cart-items").innerHTML = entries.map(([id, quantity]) => {
        const item = menuItems.find((menuItem) => menuItem.id === id);
        return `
            <div class="cart-row">
                <h3>${escapeHtml(item.name)}</h3>
                <span class="cart-row-price">${formatPrice(item.price * quantity)}</span>
                <div class="quantity-control" aria-label="${escapeHtml(item.name)} quantity">
                    <button type="button" data-quantity="${escapeHtml(id)}" data-change="-1" aria-label="Remove one ${escapeHtml(item.name)}">−</button>
                    <span>${quantity}</span>
                    <button type="button" data-quantity="${escapeHtml(id)}" data-change="1" aria-label="Add one ${escapeHtml(item.name)}">+</button>
                </div>
            </div>
        `;
    }).join("");
    document.querySelector("#cart-subtotal").textContent = formatPrice(cartTotal());
    document.querySelector("#checkout-subtotal").textContent = formatPrice(cartTotal());
}

function openCart() {
    cartDrawer.classList.add("open");
    cartDrawer.setAttribute("aria-hidden", "false");
    drawerBackdrop.hidden = false;
    document.body.classList.add("drawer-open");
    requestAnimationFrame(() => drawerBackdrop.classList.add("visible"));
    document.querySelector("#close-cart").focus();
}

function closeCart() {
    cartDrawer.classList.remove("open");
    cartDrawer.setAttribute("aria-hidden", "true");
    drawerBackdrop.classList.remove("visible");
    document.body.classList.remove("drawer-open");
    window.setTimeout(() => {
        if (!cartDrawer.classList.contains("open")) drawerBackdrop.hidden = true;
    }, 250);
}

async function loadMenu() {
    try {
        const response = await fetch("/api/menu");
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "The menu could not be loaded.");
        menuItems = data;
        renderMenu();
    } catch (error) {
        menuStatus.textContent = error.message || "Could not connect to the menu. Please try again.";
    }
}

categoryList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-category]");
    if (!button) return;
    activeCategory = button.dataset.category;
    renderCategories();
    renderMenu();
});

menuGrid.addEventListener("click", (event) => {
    const button = event.target.closest("[data-add]");
    if (!button) return;
    const id = button.dataset.add;
    cart.set(id, (cart.get(id) || 0) + 1);
    renderCart();
    button.textContent = "✓";
    window.setTimeout(() => { button.textContent = "+"; }, 700);
});

document.querySelector("#cart-items").addEventListener("click", (event) => {
    const button = event.target.closest("[data-quantity]");
    if (!button) return;
    const id = button.dataset.quantity;
    const nextQuantity = (cart.get(id) || 0) + Number(button.dataset.change);
    if (nextQuantity <= 0) cart.delete(id);
    else cart.set(id, nextQuantity);
    renderCart();
});

document.querySelector("#open-cart").addEventListener("click", openCart);
document.querySelector("#close-cart").addEventListener("click", closeCart);
drawerBackdrop.addEventListener("click", closeCart);
document.querySelector("#browse-menu").addEventListener("click", () => {
    closeCart();
    document.querySelector("#menu").scrollIntoView({ behavior: "smooth" });
});

document.querySelector("#checkout-button").addEventListener("click", () => {
    closeCart();
    checkoutDialog.showModal();
});
document.querySelector("#close-checkout").addEventListener("click", () => checkoutDialog.close());

document.querySelectorAll('input[name="fulfilment"]').forEach((input) => {
    input.addEventListener("change", () => {
        const isDelivery = document.querySelector('input[name="fulfilment"]:checked').value === "Delivery";
        const address = document.querySelector("#delivery-address");
        address.hidden = !isDelivery;
        address.querySelector("input").required = isDelivery;
    });
});

document.querySelector("#checkout-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!event.currentTarget.reportValidity()) return;

    const submitButton = event.currentTarget.querySelector('button[type="submit"]');
    const errorMessage = document.querySelector("#checkout-error");
    const formData = new FormData(event.currentTarget);
    const customerName = formData.get("customerName").trim();
    const fulfilment = formData.get("fulfilment");
    const address = formData.get("address").trim();

    errorMessage.hidden = true;
    submitButton.disabled = true;
    submitButton.textContent = "Saving your order…";
    try {
        const response = await fetch("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                customerName,
                phone: formData.get("phone").trim(),
                fulfilment,
                address: fulfilment === "Delivery" ? address : null,
                items: [...cart.entries()].map(([productId, quantity]) => ({ productId, quantity }))
            })
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "We couldn't save your order. Please try again.");

        document.querySelector("#confirmation-name").textContent = customerName;
        document.querySelector("#confirmation-message").textContent = `Order #${result.orderId} has been saved. The Chipz Inn team can now confirm it with you.`;
        document.querySelector("#confirmation-order").innerHTML = [
            ...result.items.map((item) => `<div class="confirmation-line"><span>${item.quantity} × ${escapeHtml(item.name)}</span><strong>${formatPrice(item.lineTotal)}</strong></div>`),
            `<div class="confirmation-line total-line"><span>Subtotal · ${fulfilment}</span><strong>${formatPrice(result.total)}</strong></div>`
        ].join("");

        checkoutDialog.close();
        confirmationDialog.showModal();
        cart.clear();
        renderCart();
        event.currentTarget.reset();
        document.querySelector("#delivery-address").hidden = true;
        document.querySelector("#delivery-address input").required = false;
    } catch (error) {
        errorMessage.textContent = error.message || "Could not connect to the ordering service. Please try again.";
        errorMessage.hidden = false;
    } finally {
        submitButton.disabled = false;
        submitButton.innerHTML = 'Review my order <span aria-hidden="true">→</span>';
    }
});

document.querySelector("#close-confirmation").addEventListener("click", () => confirmationDialog.close());
document.querySelector("#done-button").addEventListener("click", () => confirmationDialog.close());
document.querySelector("#current-year").textContent = new Date().getFullYear();

renderCategories();
renderCart();
loadMenu();
