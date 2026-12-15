"use strict";

const PAGE_SIZE = 10;
let currentPage = 1;

const productsContainer = document.getElementById("products");
const statusElement = document.getElementById("status");
const pagination = document.getElementById("pagination");
const loginSection = document.getElementById("login-section");
const catalogSection = document.getElementById("catalog-section");
const loginForm = document.getElementById("login-form");
const loginError = document.getElementById("login-error");
const usernameElement = document.getElementById("username");
const userControls = document.getElementById("user-controls");
const logoutButton = document.getElementById("logout");
let token = localStorage.getItem("token");

function getValue(product, ...keys) {
  for (const key of keys) {
    if (product[key] !== undefined && product[key] !== null) {
      return product[key];
    }
  }
  return null;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };
    return entities[character];
  });
}

function formatPrice(value) {
  if (value === null || value === undefined) {
    return "Price unavailable";
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(Number(value));
}

function createProduct(product) {
  const name = getValue(product, "name", "title", "productName") || "Unnamed product";
  const description = getValue(product, "description", "desc") || "";
  const sku = getValue(product, "sku", "SKU", "code") || "N/A";
  const price = getValue(product, "price", "currentPrice", "current_price");
  const oldPrice = getValue(product, "oldPrice", "old_price", "originalPrice", "original_price");
  const rating = getValue(product, "rating", "averageRating", "average_rating");
  const ratingCount = getValue(product, "ratingCount", "rating_count", "reviewsCount", "reviews_count");
  const weight = getValue(product, "weight", "weightKg", "weight_kg");
  const stock = getValue(product, "stock", "stockQuantity", "stock_quantity", "quantity");
  const featured = getValue(product, "featured", "isFeatured", "is_featured");
  const discount = getValue(product, "discount", "discountPercent", "discount_percent");
  const image = getValue(product, "image", "imageUrl", "image_url", "thumbnail");
  const productElement = document.createElement("article");
  productElement.className = "product";

  if (featured) {
    productElement.classList.add("featured");
  }
  if (stock !== null && Number(stock) < 5) {
    productElement.classList.add("low-stock");
  }

  productElement.innerHTML = `
        <div class="product-thumb">
            ${image ? `<img src="${escapeHTML(image)}" alt="${escapeHTML(name)}">` : `<span>No image</span>`}
        </div>

        <div class="product-info">
            <div class="product-top">
                <h3 class="product-title">${escapeHTML(name)}</h3>
                ${featured ? '<span class="label label-featured">Featured</span>' : ""}
                ${discount ? `<span class="label label-sale">-${escapeHTML(discount)}%</span>` : ""}
            </div>
            
            <p class="product-desc">${escapeHTML(description)}</p>
            
            <div class="product-specs">
                <span>SKU: ${escapeHTML(sku)}</span>
                ${weight !== null ? `<span>Weight: ${escapeHTML(weight)} kg</span>` : ""}
                ${rating !== null ? `<span>Rating: ${escapeHTML(rating)} / 5</span>` : ""}
                ${ratingCount !== null ? `<span>Reviews: ${escapeHTML(ratingCount)}</span>` : ""}
            </div>
        </div>

        <div class="product-side">
            <div class="price">
                ${formatPrice(price)}
            </div>

            ${oldPrice !== null ? `<div class="old-price">${formatPrice(oldPrice)}</div>` : ""}

            <div class="stock ${Number(stock) < 5 ? "low" : "in-stock"}">
                ${stock !== null ? `Stock: ${escapeHTML(stock)}` : "Stock unavailable"}
            </div>
        </div>`;

  return productElement;
}

function renderProducts(products) {
  productsContainer.innerHTML = "";
  products.forEach(product => {
    productsContainer.appendChild(createProduct(product));
  });
}

function showLogin() {
  loginSection.hidden = false;
  catalogSection.hidden = true;
  userControls.hidden = true;
}

function showCatalog(login) {
  loginSection.hidden = true;
  catalogSection.hidden = false;
  userControls.hidden = false;
  usernameElement.textContent = login;
}

function decodeToken(token) {
  try {
    const payload = token.split(".")[1];
    if (!payload) {
      return null;
    }
    const base64 = payload
        .replace(/-/g, "+")
        .replace(/_/g, "/");
    return JSON.parse(atob(base64));
  }
  catch {
    return null;
  }
}

function getTokenLogin() {
  if (!token) {
    return null;
  }
  const payload = decodeToken(token);
  if (!payload || !payload.login || !payload.exp) {
    return null;
  }
  if (payload.exp <= Math.floor(Date.now() / 1000)) {
    return null;
  }
  return payload.login;
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  loginError.textContent = "";
  const login = document.getElementById("login").value;
  const password = document.getElementById("password").value;
  try {
    const response = await fetch("/auth", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ login, password })
    });

    const result = await response.json();
    if (!response.ok) {
      loginError.textContent = result.error || "Invalid login or password";
      return;
    }
    token = result.token;
    localStorage.setItem("token", token);
    const username = getTokenLogin();
    if (!username) {
      logout();
      loginError.textContent = "Invalid token received from server";
      return;
    }

    currentPage = 1;
    showCatalog(username);
    await loadProducts();
  }
  catch (error) {
    loginError.textContent = "Could not connect to the server";
    console.error(error);
  }
});

function logout() {
  token = null;
  localStorage.removeItem("token");
  productsContainer.innerHTML = "";
  statusElement.textContent = "";
  showLogin();
}

logoutButton.addEventListener("click", logout);

async function loadProducts() {
  if (!token) {
    showLogin();
    return;
  }
  statusElement.textContent = "Loading products...";
  try {
    const response = await fetch(
        `/api/products?page=${currentPage}&limit=${PAGE_SIZE}`,
        {
          headers: {
            "Authorization": `Bearer ${token}`
          }
        }
    );
    if (response.status === 401) {
      logout();
      loginError.textContent = "Your session has expired. Please log in again.";
      return;
    }
    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Could not load products");
    }
    renderProducts(result.data);
    const page = result.pagination;
    statusElement.textContent =
        `Showing ${result.data.length} products`;
    updatePagination(page);
  }
  catch (error) {
    statusElement.textContent = "Error loading products";
    console.error(error);
  }
}

function updatePagination(page) {
  let pageInfo = pagination.querySelector(".page-info");
  if (!pageInfo) {
    pageInfo = document.createElement("span");
    pageInfo.className = "page-info";
    pagination.insertBefore(pageInfo, pagination.firstChild);
  }
  pageInfo.textContent = `Page ${page.page} of ${page.totalPages}`;
  document.getElementById("prev-btn").disabled = !page.hasPrev;
  document.getElementById("next-btn").disabled = !page.hasNext;
}

document.getElementById("prev-btn").addEventListener("click", () => {
  if (currentPage > 1) {
    currentPage--;
    loadProducts();
  }
});

document.getElementById("next-btn").addEventListener("click", () => {
  currentPage++;
  loadProducts();
});

const savedLogin = getTokenLogin();
if (savedLogin) {
  showCatalog(savedLogin);
  loadProducts();
}
else {
  logout();
}