import { ItemsDB, OutfitsDB, ProfileDB } from "./db.js";

const CATEGORIES = [
  { key: "outerwear", label: "Abrigo/Chaqueta" },
  { key: "top", label: "Top/Blusa" },
  { key: "dress", label: "Vestido" },
  { key: "bottom", label: "Pantalón/Falda" },
  { key: "shoes", label: "Zapatos" },
  { key: "accessory", label: "Accesorio" },
];

const FLATLAY_ORDER = ["outerwear", "top", "dress", "bottom", "shoes"];

const catLabel = (key) => CATEGORIES.find((c) => c.key === key)?.label ?? key;

let allItems = [];
let activeFilter = "all";
let builderSelection = {};
let pendingItemBlob = null;
let selectedTryonItemId = null;
let tryonClientPromise = null;

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function blobUrl(blob) {
  return URL.createObjectURL(blob);
}

/* ---------- Tabs ---------- */
$$(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    $$(".tab-btn").forEach((b) => b.classList.remove("active"));
    $$(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    $(`#tab-${btn.dataset.tab}`).classList.add("active");
  });
});

/* ---------- Closet ---------- */
async function loadItems() {
  allItems = await ItemsDB.getAll();
  renderCategoryFilters();
  renderClosetGrid();
  renderBuilderPickers();
  renderTryonPicker();
}

function renderCategoryFilters() {
  const el = $("#category-filters");
  el.innerHTML = "";
  const chips = [{ key: "all", label: "Todo" }, ...CATEGORIES];
  chips.forEach((c) => {
    const btn = document.createElement("button");
    btn.className = "filter-chip" + (activeFilter === c.key ? " active" : "");
    btn.textContent = c.label;
    btn.addEventListener("click", () => {
      activeFilter = c.key;
      renderCategoryFilters();
      renderClosetGrid();
    });
    el.appendChild(btn);
  });
}

function renderClosetGrid() {
  const grid = $("#closet-grid");
  const empty = $("#closet-empty");
  grid.innerHTML = "";
  const items = activeFilter === "all" ? allItems : allItems.filter((i) => i.category === activeFilter);
  empty.hidden = allItems.length > 0;
  items.forEach((item) => {
    const card = document.createElement("div");
    card.className = "item-card";
    card.innerHTML = `
      <span class="cat-badge">${catLabel(item.category)}</span>
      <button class="delete-btn" title="Eliminar">✕</button>
      <img src="${blobUrl(item.photo)}" />
      <div class="meta">${item.note || item.color || ""}</div>
    `;
    card.querySelector(".delete-btn").addEventListener("click", async () => {
      if (confirm("¿Eliminar esta prenda?")) {
        await ItemsDB.delete(item.id);
        await loadItems();
      }
    });
    grid.appendChild(card);
  });
}

/* ---------- Add item modal ---------- */
const modal = $("#add-item-modal");

function fillCategorySelect() {
  const sel = $("#item-category");
  sel.innerHTML = CATEGORIES.map((c) => `<option value="${c.key}">${c.label}</option>`).join("");
}
fillCategorySelect();

function openModal() {
  pendingItemBlob = null;
  $("#item-photo-preview").hidden = true;
  $("#item-photo-preview").src = "";
  $("#upload-label").textContent = "📷 Toca para elegir/tomar foto";
  $("#item-photo-input").value = "";
  $("#item-color").value = "";
  $("#item-note").value = "";
  modal.hidden = false;
}
function closeModal() {
  modal.hidden = true;
}

$("#btn-add-item").addEventListener("click", openModal);
$("#btn-cancel-item").addEventListener("click", closeModal);

$("#item-photo-input").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  pendingItemBlob = file;
  const preview = $("#item-photo-preview");
  preview.src = blobUrl(file);
  preview.hidden = false;
  $("#upload-label").textContent = "✅ Foto lista (toca para cambiar)";
});

$("#btn-confirm-item").addEventListener("click", async () => {
  if (!pendingItemBlob) {
    alert("Primero elige una foto de la prenda.");
    return;
  }
  await ItemsDB.add({
    photo: pendingItemBlob,
    category: $("#item-category").value,
    color: $("#item-color").value.trim(),
    note: $("#item-note").value.trim(),
    createdAt: Date.now(),
  });
  closeModal();
  await loadItems();
});

/* ---------- Outfit builder ---------- */
function renderBuilderPickers() {
  const el = $("#builder-pickers");
  el.innerHTML = "";
  CATEGORIES.forEach((cat) => {
    const row = document.createElement("div");
    row.className = "picker-row";
    const items = allItems.filter((i) => i.category === cat.key);
    row.innerHTML = `<label>${cat.label}</label>`;
    const scroll = document.createElement("div");
    scroll.className = "picker-scroll";

    const noneThumb = document.createElement("div");
    noneThumb.className = "picker-thumb none-opt" + (!builderSelection[cat.key] ? " selected" : "");
    noneThumb.textContent = "Ninguno";
    noneThumb.addEventListener("click", () => {
      delete builderSelection[cat.key];
      renderBuilderPickers();
      renderOutfitPreview();
    });
    scroll.appendChild(noneThumb);

    items.forEach((item) => {
      const img = document.createElement("img");
      img.className = "picker-thumb" + (builderSelection[cat.key] === item.id ? " selected" : "");
      img.src = blobUrl(item.photo);
      img.addEventListener("click", () => {
        builderSelection[cat.key] = item.id;
        renderBuilderPickers();
        renderOutfitPreview();
      });
      scroll.appendChild(img);
    });

    if (items.length === 0) {
      const msg = document.createElement("span");
      msg.className = "flatlay-empty";
      msg.textContent = "  Sin prendas en esta categoría";
      scroll.appendChild(msg);
    }

    row.appendChild(scroll);
    el.appendChild(row);
  });
  renderOutfitPreview();
}

function itemById(id) {
  return allItems.find((i) => i.id === id);
}

function buildFlatlay(container, selection) {
  container.innerHTML = "";
  const hasAny = Object.keys(selection).length > 0;
  if (!hasAny) {
    container.innerHTML = '<span class="flatlay-empty">Elige prendas para ver el outfit aquí</span>';
    return;
  }
  FLATLAY_ORDER.forEach((key) => {
    const id = selection[key];
    if (!id) return;
    const item = itemById(id);
    if (!item) return;
    const img = document.createElement("img");
    img.src = blobUrl(item.photo);
    container.appendChild(img);
  });
  if (selection.accessory) {
    const item = itemById(selection.accessory);
    if (item) {
      const row = document.createElement("div");
      row.className = "accessories-row";
      const img = document.createElement("img");
      img.src = blobUrl(item.photo);
      row.appendChild(img);
      container.appendChild(row);
    }
  }
}

function renderOutfitPreview() {
  buildFlatlay($("#outfit-preview"), builderSelection);
}

$("#btn-save-outfit").addEventListener("click", async () => {
  if (Object.keys(builderSelection).length === 0) {
    alert("Elige al menos una prenda antes de guardar.");
    return;
  }
  const name = $("#outfit-name").value.trim() || "Outfit sin nombre";
  await OutfitsDB.add({
    name,
    selection: { ...builderSelection },
    createdAt: Date.now(),
  });
  $("#outfit-name").value = "";
  builderSelection = {};
  renderBuilderPickers();
  await loadOutfits();
});

/* ---------- Saved outfits ---------- */
async function loadOutfits() {
  const outfits = await OutfitsDB.getAll();
  const list = $("#outfits-list");
  const empty = $("#outfits-empty");
  list.innerHTML = "";
  empty.hidden = outfits.length > 0;
  outfits
    .sort((a, b) => b.createdAt - a.createdAt)
    .forEach((outfit) => {
      const card = document.createElement("div");
      card.className = "item-card outfit-card";
      card.innerHTML = `
        <button class="delete-btn" title="Eliminar">✕</button>
        <div class="name">${outfit.name}</div>
        <div class="flatlay"></div>
      `;
      buildFlatlay(card.querySelector(".flatlay"), outfit.selection);
      card.querySelector(".delete-btn").addEventListener("click", async (e) => {
        e.stopPropagation();
        if (confirm("¿Eliminar este outfit?")) {
          await OutfitsDB.delete(outfit.id);
          await loadOutfits();
        }
      });
      card.addEventListener("click", () => {
        builderSelection = { ...outfit.selection };
        $$(".tab-btn").forEach((b) => b.classList.remove("active"));
        $$(".tab-panel").forEach((p) => p.classList.remove("active"));
        $('.tab-btn[data-tab="outfits"]').classList.add("active");
        $("#tab-outfits").classList.add("active");
        renderBuilderPickers();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
      list.appendChild(card);
    });
}

/* ---------- Try-on tab ---------- */
async function renderProfilePreview() {
  const profile = await ProfileDB.get();
  const el = $("#profile-preview");
  if (profile?.photo) {
    el.innerHTML = `<img src="${blobUrl(profile.photo)}" />`;
  } else {
    el.textContent = "Sin foto todavía";
  }
}

$("#profile-input").addEventListener("change", async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  await ProfileDB.set(file);
  await renderProfilePreview();
  await updateGenerateButtonState();
});

function renderTryonPicker() {
  const el = $("#tryon-item-picker");
  el.innerHTML = "";
  if (allItems.length === 0) {
    el.innerHTML = '<p class="flatlay-empty">Agrega prendas en la pestaña Clóset primero.</p>';
    return;
  }
  const label = document.createElement("p");
  label.style.fontWeight = "600";
  label.style.fontSize = "0.85rem";
  label.textContent = "Elige la prenda a probar:";
  el.appendChild(label);

  allItems.forEach((item) => {
    const row = document.createElement("div");
    row.className = "tryon-outfit-item" + (selectedTryonItemId === item.id ? " selected" : "");
    row.innerHTML = `
      <img src="${blobUrl(item.photo)}" />
      <span class="name">${catLabel(item.category)}${item.note ? " · " + item.note : ""}</span>
    `;
    row.addEventListener("click", async () => {
      selectedTryonItemId = item.id;
      renderTryonPicker();
      await updateGenerateButtonState();
    });
    el.appendChild(row);
  });
}

async function updateGenerateButtonState() {
  const profile = await ProfileDB.get();
  $("#btn-tryon-generate").disabled = !(profile?.photo && selectedTryonItemId);
}

$("#btn-tryon-generate").addEventListener("click", async () => {
  const profile = await ProfileDB.get();
  const item = itemById(selectedTryonItemId);
  if (!profile?.photo || !item) return;

  const resultBox = $("#tryon-result");
  const statusEl = $("#tryon-status");
  const btn = $("#btn-tryon-generate");
  btn.disabled = true;
  resultBox.innerHTML = '<span class="flatlay-empty">Generando… puede tardar 30-90 segundos (usa una GPU gratuita compartida).</span>';
  statusEl.textContent = "";

  try {
    const { Client, handle_file } = await import("https://esm.sh/@gradio/client");
    if (!tryonClientPromise) {
      statusEl.textContent = "Conectando con el visor…";
      tryonClientPromise = Client.connect("yisol/IDM-VTON");
    }
    const client = await tryonClientPromise;
    statusEl.textContent = "Generando la imagen…";
    const result = await client.predict("/tryon", {
      dict: { background: handle_file(profile.photo), layers: [], composite: null },
      garm_img: handle_file(item.photo),
      garment_des: item.note || catLabel(item.category),
      is_checked: true,
      is_checked_crop: false,
      denoise_steps: 30,
      seed: 42,
    });
    const output = result.data?.[0];
    const imgUrl = output?.url;
    if (!imgUrl) throw new Error("Respuesta sin imagen");
    resultBox.innerHTML = `<img src="${imgUrl}" alt="Resultado del try-on" />`;
    statusEl.textContent = "¡Listo!";
  } catch (err) {
    console.error("Try-on error:", err);
    resultBox.innerHTML = '<span class="flatlay-empty">No se pudo generar (el visor puede estar ocupado, dormido, o sin cupo gratis por ahora). Intenta de nuevo en un momento o usa los enlaces manuales de abajo.</span>';
    statusEl.textContent = "";
    tryonClientPromise = null;
  } finally {
    btn.disabled = !!(profile?.photo && selectedTryonItemId);
  }
});

/* ---------- Init ---------- */
(async function init() {
  await renderProfilePreview();
  await loadItems();
  await loadOutfits();
  await updateGenerateButtonState();
})();
