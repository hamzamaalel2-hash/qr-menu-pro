
const SUPABASE_URL = "https://cfcdglrftthgipomlzol.supabase.co";

const SUPABASE_KEY = "sb_publishable_yTvwK5CS2zMQkSzkxgWpGw__0v_MXPC";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

// عناصر القائمة
const menu = document.getElementById("menu");
const categoriesContainer = document.getElementById("categories");

// عناصر السلة
const cartButton = document.getElementById("cart-button");
const cartPanel = document.getElementById("cart-panel");
const cartItems = document.getElementById("cart-items");
const cartCount = document.getElementById("cart-count");
const cartTotal = document.getElementById("cart-total");
const cartMessage = document.getElementById("cart-message");
const sendOrderButton = document.getElementById("send-order");
const customerNote = document.getElementById("customer-note");

let products = [];
let categories = [];
let cart = [];

let currentRestaurant = null;
let currentTable = null;
let orderingEnabled = false;
let sendingOrder = false;

// معلومات الرابط
const params = new URLSearchParams(window.location.search);
const restaurantId = params.get("id");
const tableToken = params.get("table");

// تنسيق الأسعار
function formatPrice(value) {
  return Number(value).toFixed(3) + " TND";
}

// =====================================
// تحميل المطعم
// =====================================

async function loadRestaurant() {
  try {
    if (!restaurantId) {
      showMessage("Restaurant not found.");
      return;
    }

    const { data: restaurant, error } = await supabaseClient
      .from("restaurants")
      .select("*")
      .eq("slug", restaurantId)
      .eq("active", true)
      .single();

    if (error) throw error;

    currentRestaurant = restaurant;

    document.title = restaurant.name + " | QR Menu";

    document.getElementById("restaurant-name").textContent =
      restaurant.name;

    document.documentElement.style.setProperty(
      "--green",
      restaurant.primary_color || "#173c35"
    );

    document.documentElement.style.setProperty(
      "--gold",
      restaurant.secondary_color || "#d8c59a"
    );

    document.documentElement.style.setProperty(
      "--background",
      restaurant.background_color || "#f5f6f0"
    );

    document.documentElement.style.setProperty(
      "--text",
      restaurant.text_color || "#222222"
    );

    if (restaurant.logo_url) {
      const logo = document.getElementById("restaurant-logo");
      logo.src = restaurant.logo_url;
      logo.hidden = false;
    }

    // التثبت من الطاولة
    if (tableToken) {
      await loadTable(restaurant.id);
    }

    // الطلبات للمطاعم Premium ومن QR طاولة صحيح فقط
    orderingEnabled =
      restaurant.plan === "premium" &&
      currentTable !== null;

    if (cartButton) {
      cartButton.hidden = !orderingEnabled;
    }

    await loadCategories(restaurant.id);
    await loadProducts(restaurant.id);

    if (orderingEnabled) {
      renderCart();
    }

  } catch (error) {
    console.error("Restaurant error:", error);
    showMessage("Restaurant not found or unavailable.");
  }
}

// =====================================
// التثبت من QR الطاولة
// =====================================

async function loadTable(id) {
  const { data: table, error } = await supabaseClient
    .from("restaurant_tables")
    .select("id, table_number")
    .eq("restaurant_id", id)
    .eq("qr_token", tableToken)
    .eq("active", true)
    .single();

  if (error || !table) {
    console.error("Table error:", error);
    showTableMessage("Table non reconnue.");
    return;
  }

  currentTable = table;

  showTableMessage(
    "Vous êtes à la Table " + table.table_number
  );
}

function showTableMessage(message) {
  let banner = document.getElementById("table-info");

  if (!banner) {
    banner = document.createElement("div");
    banner.id = "table-info";

    banner.style.cssText = `
      background: var(--green, #173c35);
      color: white;
      padding: 14px;
      margin: 15px auto;
      border-radius: 10px;
      text-align: center;
      font-size: 18px;
      font-weight: bold;
      max-width: 500px;
    `;

    const name = document.getElementById("restaurant-name");

    if (name) {
      name.insertAdjacentElement("afterend", banner);
    } else {
      menu.parentElement.insertBefore(banner, menu);
    }
  }

  banner.textContent = message;
}

// =====================================
// تحميل التصنيفات
// =====================================

async function loadCategories(id) {
  const { data, error } = await supabaseClient
    .from("categories")
    .select("*")
    .eq("restaurant_id", id)
    .eq("active", true)
    .order("sort_order");

  if (error) throw error;

  categories = data || [];

  displayCategories();
}

function displayCategories() {
  categoriesContainer.innerHTML = `
    <button type="button" data-category="all">All</button>
  `;

  categories.forEach(category => {
    const button = document.createElement("button");

    button.type = "button";
    button.dataset.category = category.id;
    button.textContent = category.name_fr;

    categoriesContainer.appendChild(button);
  });
}

// =====================================
// تحميل المنتجات
// =====================================

async function loadProducts(id) {
  const { data, error } = await supabaseClient
    .from("products")
    .select("*")
    .eq("restaurant_id", id)
    .eq("available", true)
    .order("created_at");

  if (error) throw error;

  products = data || [];

  displayProducts(products);
}

// =====================================
// عرض المنتجات
// =====================================

function displayProducts(items) {
  menu.innerHTML = "";

  if (!items.length) {
    showMessage("No products available.");
    return;
  }

  items.forEach(product => {
    const article = document.createElement("article");
    article.className = "menu-item";

    if (product.image_url) {
      const image = document.createElement("img");

      image.src = product.image_url;
      image.alt = product.name_fr;
      image.loading = "lazy";

      article.appendChild(image);
    }

    const info = document.createElement("div");
    info.className = "item-info";

    const title = document.createElement("h3");
    title.textContent = product.name_fr;

    const description = document.createElement("p");
    description.textContent = product.description_fr || "";

    const price = document.createElement("span");
    price.className = "price";
    price.textContent = formatPrice(product.price);

    info.append(title, description, price);

    // زر السلة يظهر فقط للمطاعم Premium
    if (orderingEnabled) {
      const addButton = document.createElement("button");

      addButton.type = "button";
      addButton.textContent = "Ajouter au panier";

      addButton.style.cssText = `
        display: block;
        margin-top: 12px;
        padding: 10px 15px;
        border: none;
        border-radius: 8px;
        background: var(--green, #173c35);
        color: white;
        cursor: pointer;
        font-weight: bold;
      `;

      addButton.addEventListener("click", () => {
        addToCart(product.id);
      });

      info.appendChild(addButton);
    }

    article.appendChild(info);
    menu.appendChild(article);
  });
}

// =====================================
// فلترة التصنيفات
// =====================================

function showCategory(categoryId) {
  if (categoryId === "all") {
    displayProducts(products);
    return;
  }

  const filtered = products.filter(
    product => product.category_id === categoryId
  );

  displayProducts(filtered);
}

categoriesContainer.addEventListener("click", event => {
  const button = event.target.closest("button[data-category]");

  if (!button) return;

  showCategory(button.dataset.category);
});

// =====================================
// إضافة منتج للسلة
// =====================================

function addToCart(productId) {
  if (!orderingEnabled) return;

  const product = products.find(
    item => item.id === productId
  );

  if (!product) return;

  const existing = cart.find(
    item => item.product_id === productId
  );

  if (existing) {
    if (existing.quantity >= 20) {
      alert("Maximum 20 unités par produit.");
      return;
    }

    existing.quantity++;
  } else {
    cart.push({
      product_id: product.id,
      name: product.name_fr,
      price: Number(product.price),
      quantity: 1
    });
  }

  renderCart();
}

// =====================================
// تغيير الكمية
// =====================================

function changeQuantity(productId, change) {
  const item = cart.find(
    product => product.product_id === productId
  );

  if (!item) return;

  item.quantity += change;

  if (item.quantity <= 0) {
    cart = cart.filter(
      product => product.product_id !== productId
    );
  }

  if (item.quantity > 20) {
    item.quantity = 20;
  }

  renderCart();
}

// =====================================
// عرض السلة
// =====================================

function renderCart() {
  if (!cartItems) return;

  cartItems.innerHTML = "";

  if (cart.length === 0) {
    cartItems.innerHTML = "<p>Votre panier est vide.</p>";
  }

  let total = 0;
  let count = 0;

  cart.forEach(item => {
    const lineTotal = item.price * item.quantity;

    total += lineTotal;
    count += item.quantity;

    const line = document.createElement("div");
    line.className = "cart-line";

    const name = document.createElement("div");

    const strong = document.createElement("strong");
    strong.textContent = item.name;

    const small = document.createElement("small");
    small.textContent = formatPrice(item.price) + " / unité";

    name.append(strong, document.createElement("br"), small);

    const controls = document.createElement("div");
    controls.className = "cart-quantity";

    const minus = document.createElement("button");
    minus.type = "button";
    minus.textContent = "−";

    minus.addEventListener("click", () => {
      changeQuantity(item.product_id, -1);
    });

    const quantity = document.createElement("span");
    quantity.textContent = item.quantity;

    const plus = document.createElement("button");
    plus.type = "button";
    plus.textContent = "+";

    plus.addEventListener("click", () => {
      changeQuantity(item.product_id, 1);
    });

    controls.append(minus, quantity, plus);

    const subtotal = document.createElement("div");
    subtotal.textContent = formatPrice(lineTotal);

    line.append(name, controls, subtotal);

    cartItems.appendChild(line);
  });

  if (cartCount) {
    cartCount.textContent = count;
  }

  if (cartTotal) {
    cartTotal.textContent = "Total : " + formatPrice(total);
  }

  if (sendOrderButton) {
    sendOrderButton.disabled =
      cart.length === 0 || sendingOrder;

    sendOrderButton.textContent = "Envoyer la commande";
  }
}

// =====================================
// فتح وغلق السلة
// =====================================

if (cartButton && cartPanel) {
  cartButton.addEventListener("click", () => {
    cartPanel.classList.add("open");

    if (cartMessage) {
      cartMessage.textContent = "";
    }
  });
}

const closeCartButton = document.getElementById("close-cart");

if (closeCartButton && cartPanel) {
  closeCartButton.addEventListener("click", () => {
    cartPanel.classList.remove("open");
  });
}

if (cartPanel) {
  cartPanel.addEventListener("click", event => {
    if (event.target === cartPanel) {
      cartPanel.classList.remove("open");
    }
  });
}

// =====================================
// إرسال الطلب إلى Supabase
// =====================================

if (sendOrderButton) {
  sendOrderButton.addEventListener("click", async () => {
    if (
      !orderingEnabled ||
      !currentTable ||
      cart.length === 0 ||
      sendingOrder
    ) {
      return;
    }

    sendingOrder = true;

    sendOrderButton.disabled = true;
    sendOrderButton.textContent = "Envoi en cours...";

    if (cartMessage) {
      cartMessage.textContent = "";
    }

    try {
      const items = cart.map(item => ({
        product_id: item.product_id,
        quantity: item.quantity
      }));

      const note = customerNote
        ? customerNote.value.trim()
        : "";

      const { data, error } = await supabaseClient.rpc(
        "create_restaurant_order",
        {
          p_table_token: tableToken,
          p_items: items,
          p_note: note || null
        }
      );

      if (error) throw error;

      cart = [];
      renderCart();

      if (customerNote) {
        customerNote.value = "";
      }

      if (cartMessage) {
        cartMessage.textContent =
          "Commande envoyée avec succès !";

        cartMessage.style.color = "green";
      }

    } catch (error) {
      console.error("Order error:", error);

      if (cartMessage) {
        cartMessage.textContent =
          "Erreur : " + (error.message || "Impossible d'envoyer la commande");

        cartMessage.style.color = "red";
      }

    } finally {
      sendingOrder = false;
      renderCart();
    }
  });
}

// =====================================
// رسائل الأخطاء
// =====================================

function showMessage(message) {
  menu.innerHTML = "";

  const paragraph = document.createElement("p");
  paragraph.textContent = message;

  menu.appendChild(paragraph);
}

// =====================================
// تشغيل الموقع
// =====================================

loadRestaurant();

