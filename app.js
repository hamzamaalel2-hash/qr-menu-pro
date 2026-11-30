
const SUPABASE_URL = "https://cfcdglrftthgipomlzol.supabase.co";

const SUPABASE_KEY = "sb_publishable_yTvwK5CS2zMQkSzkxgWpGw__0v_MXPC";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const menu = document.getElementById("menu");
const categoriesContainer = document.getElementById("categories");

let products = [];
let categories = [];

const restaurantId = new URLSearchParams(window.location.search).get("id");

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

    document.title = restaurant.name + " | QR Menu";

    document.getElementById("restaurant-name").textContent = restaurant.name;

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

    await loadCategories(restaurant.id);
    await loadProducts(restaurant.id);

  } catch (error) {
    console.error("Restaurant error:", error);
    showMessage("Restaurant not found or unavailable.");
  }
}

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

function displayProducts(items) {
  menu.innerHTML = "";

  if (!items.length) {
    showMessage("No products available.");
    return;
  }

  items.forEach(product => {
    const article = document.createElement("article");
    article.className = "menu-item";

    const image = document.createElement("img");
    image.src = product.image_url || "";
    image.alt = product.name_fr;
    image.loading = "lazy";

    const info = document.createElement("div");
    info.className = "item-info";

    const title = document.createElement("h3");
    title.textContent = product.name_fr;

    const description = document.createElement("p");
    description.textContent = product.description_fr || "";

    const price = document.createElement("span");
    price.className = "price";
    price.textContent = Number(product.price).toFixed(3) + " TND";

    info.append(title, description, price);
    article.append(image, info);
    menu.appendChild(article);
  });
}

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

function showMessage(message) {
  menu.innerHTML = "";
  const paragraph = document.createElement("p");
  paragraph.textContent = message;
  menu.appendChild(paragraph);
}

loadRestaurant();
