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
let activeOrderId = null;
let orderStatusTimer = null;
let orderStatusBox = null;
let lastCustomerOrderStatus = null;

// معلومات الرابط
const params = new URLSearchParams(window.location.search);
const restaurantId = params.get("id");
const tableToken = params.get("table");

// تنسيق الأسعار
function formatPrice(value) {
  return Number(value).toFixed(3) + " TND";
}


// =====================================
// متابعة حالة الطلبية عند الحريف
// =====================================

function createOrderStatusBox() {
  if (orderStatusBox) return orderStatusBox;

  orderStatusBox = document.createElement("section");
  orderStatusBox.id = "customer-order-status";

  orderStatusBox.style.cssText =
    "display:block;max-width:700px;margin:18px auto;padding:16px;border:2px solid var(--green,#173c35);border-radius:12px;background:white;color:#222;text-align:center;box-shadow:0 3px 12px #0001;";

  const title = document.createElement("h2");
  title.textContent = "Suivi de votre commande";
  title.style.margin = "0 0 10px";

  const message = document.createElement("p");
  message.id = "customer-order-status-message";
  message.style.cssText =
    "margin:0;font-weight:bold;font-size:17px";

  message.textContent =
    "Activez les notifications pour recevoir les mises à jour de votre commande.";

  const notificationButton = document.createElement("button");
  notificationButton.type = "button";
  notificationButton.id = "enable-customer-notifications";
  notificationButton.textContent = "🔔 Activer les notifications";

  notificationButton.style.cssText =
    "margin-top:12px;padding:10px 14px;border:0;border-radius:8px;background:var(--green,#173c35);color:white;font-weight:bold;cursor:pointer;";

  notificationButton.addEventListener(
    "click",
    enableCustomerNotifications
  );

  orderStatusBox.append(title, message, notificationButton);

  // وضع متابعة الطلب فوق القائمة، تحت معلومات الطاولة مباشرة
  const tableInfo = document.getElementById("table-info");
  const restaurantName = document.getElementById("restaurant-name");

  if (tableInfo) {
    tableInfo.insertAdjacentElement("afterend", orderStatusBox);
  } else if (restaurantName) {
    restaurantName.insertAdjacentElement("afterend", orderStatusBox);
  } else {
    const main = document.querySelector("main.container");

    if (main) {
      main.insertAdjacentElement("afterbegin", orderStatusBox);
    } else {
      document.body.insertBefore(
        orderStatusBox,
        document.body.firstChild
      );
    }
  }

  return orderStatusBox;
}


// =====================================
// تفعيل إشعارات الحريف
// =====================================

async function enableCustomerNotifications() {
  if (!("Notification" in window)) {
    alert("Les notifications ne sont pas supportées par ce navigateur.");
    return;
  }

  try {
    const permission = await Notification.requestPermission();

    const button = document.getElementById(
      "enable-customer-notifications"
    );

    if (permission === "granted") {
      if (button) {
        button.textContent = "🔔 Notifications activées";
      }

      if (
        lastCustomerOrderStatus === "accepted" ||
        lastCustomerOrderStatus === "cancelled"
      ) {
        showCustomerNotification(lastCustomerOrderStatus);
      }

    } else {
      if (button) {
        button.textContent = "Notifications non autorisées";
      }
    }

  } catch (error) {
    console.error("Notification permission error:", error);
  }
}


// =====================================
// إرسال إشعار للحريف
// =====================================

function showCustomerNotification(status) {
  if (
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return;
  }

  const messages = {
    accepted: {
      title: "Commande acceptée",
      body: "Le restaurant a accepté votre commande."
    },

    cancelled: {
      title: "Commande annulée",
      body: "Le restaurant a annulé votre commande."
    }
  };

  const item = messages[status];

  if (!item) return;

  try {
    const notification = new Notification(item.title, {
      body: item.body,
      tag: "qr-menu-order-" + activeOrderId,
      renotify: true
    });

    notification.onclick = () => {
      window.focus();
      notification.close();
    };

  } catch (error) {
    console.warn("Could not display notification:", error);
  }
}


// =====================================
// عرض حالة الطلبية
// =====================================

function displayOrderStatus(status) {
  const box = createOrderStatusBox();

  const message = document.getElementById(
    "customer-order-status-message"
  );

  const states = {
    pending: {
      text: "⏳ En attente — votre commande a été envoyée au restaurant.",
      color: "#9a6b00"
    },

    accepted: {
      text: "✅ Acceptée — le restaurant a accepté votre commande.",
      color: "#238b50"
    },

    cancelled: {
      text: "❌ Annulée — le restaurant a annulé votre commande.",
      color: "#b83232"
    },

    preparing: {
      text: "👨‍🍳 En préparation.",
      color: "#9a6b00"
    },

    ready: {
      text: "🍽️ Votre commande est prête.",
      color: "#238b50"
    },

    completed: {
      text: "✅ Commande terminée. Merci pour votre visite !",
      color: "#238b50"
    }
  };

  const state = states[status] || {
    text: "État de la commande : " + status,
    color: "#333"
  };

  message.textContent = state.text;
  message.style.color = state.color;

  box.style.display = "block";

  if (
    lastCustomerOrderStatus &&
    lastCustomerOrderStatus !== status &&
    (status === "accepted" || status === "cancelled")
  ) {
    showCustomerNotification(status);
  }

  lastCustomerOrderStatus = status;
}


// =====================================
// مفتاح حفظ الطلبية
// =====================================

function getTrackingStorageKey() {
  if (!restaurantId || !tableToken) return null;

  return "qr_menu_last_order_" +
    restaurantId + "_" + tableToken;
}


// =====================================
// استخراج رقم الطلبية
// =====================================

function extractOrderId(data) {
  if (typeof data === "string") {
    return data;
  }

  if (Array.isArray(data)) {
    return data.length === 1
      ? extractOrderId(data[0])
      : null;
  }

  if (data && typeof data === "object") {
    return (
      data.order_id ||
      data.id ||
      data.create_restaurant_order ||
      null
    );
  }

  return null;
}


// =====================================
// بداية متابعة الطلبية
// =====================================

function startOrderTracking(orderId) {
  if (!orderId || !tableToken) return;

  activeOrderId = orderId;
  lastCustomerOrderStatus = null;

  const key = getTrackingStorageKey();

  if (key) {
    try {
      sessionStorage.setItem(key, orderId);
    } catch (error) {
      console.warn("Session storage unavailable:", error);
    }
  }

  if (orderStatusTimer) {
    clearInterval(orderStatusTimer);
  }

  createOrderStatusBox();
  displayOrderStatus("pending");

  checkCustomerOrderStatus();

  orderStatusTimer = setInterval(
    checkCustomerOrderStatus,
    4000
  );
}


// =====================================
// التثبت من حالة الطلبية
// =====================================

async function checkCustomerOrderStatus() {
  if (!activeOrderId || !tableToken) return;

  try {
    const { data, error } = await supabaseClient.rpc(
      "get_restaurant_order_status",
      {
        p_order_id: activeOrderId,
        p_table_token: tableToken
      }
    );

    if (error) throw error;
    if (!data) return;

    displayOrderStatus(data);

    if (
      ["accepted", "cancelled", "completed"].includes(data)
    ) {
      if (orderStatusTimer) {
        clearInterval(orderStatusTimer);
      }

      orderStatusTimer = null;
    }

  } catch (error) {
    console.error("Order status check error:", error);
  }
}


// =====================================
// استرجاع متابعة الطلبية
// =====================================

function restoreOrderTracking() {
  const key = getTrackingStorageKey();

  if (!key) return;

  try {
    const savedOrderId = sessionStorage.getItem(key);

    if (savedOrderId) {
      startOrderTracking(savedOrderId);
    }

  } catch (error) {
    console.warn("Could not restore order tracking:", error);
  }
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

    if (!restaurant) {
      showMessage("Restaurant not found.");
      return;
    }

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
      createOrderStatusBox();
      renderCart();
      restoreOrderTracking();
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


// =====================================
// رسالة الطاولة
// =====================================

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


// =====================================
// عرض التصنيفات
// =====================================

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

      const newOrderId = extractOrderId(data);

      cart = [];
      renderCart();

      if (customerNote) {
        customerNote.value = "";
      }

      if (newOrderId) {
        startOrderTracking(newOrderId);

        if (cartMessage) {
          cartMessage.textContent =
            "Commande envoyée avec succès ! Suivez son état ci-dessus.";

          cartMessage.style.color = "green";
        }

      } else {
        if (cartMessage) {
          cartMessage.textContent =
            "Commande envoyée, mais le suivi n'a pas reçu l'identifiant de la commande.";

          cartMessage.style.color = "#b83232";
        }

        console.error(
          "create_restaurant_order returned no usable order ID:",
          data
        );
      }

    } catch (error) {
      console.error("Order error:", error);

      if (cartMessage) {
        cartMessage.textContent =
          "Erreur : " +
          (error.message || "Impossible d'envoyer la commande");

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
