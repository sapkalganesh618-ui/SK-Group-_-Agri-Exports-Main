/* =========================================================
   SK Group — admin script
   Front-end behaviour for the admin pages (Figma A1–A13).
   Two modes:
   · Preview (no database keys in config.js): sign-in is not checked, products and
     settings are kept in this browser only (localStorage), figures are sample data.
   · Live (keys set): admin-live.js registers hooks below and everything is read
     from and saved to Supabase, behind a real sign-in.
   ========================================================= */

const LIVE = Boolean(window.SKData && window.SKData.enabled);
const hooks = {}; // filled by admin-live.js in live mode

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } },
};

const CATEGORY_SLUGS = {
  "Grains & Cereals": "grains-cereals", "Pulses & Lentils": "pulses-lentils", "Oilseeds": "oilseeds",
  "Spices": "spices", "Fresh Vegetables & Fruits": "fresh-produce", "Seeds for Sowing": "seeds",
  "Animal Feed": "animal-feed", "Processed & Value-Added": "processed",
};
const CATEGORY_PHOTOS = {
  "Grains & Cereals": "grains", "Pulses & Lentils": "pulses", "Oilseeds": "oilseeds", "Spices": "spices",
  "Fresh Vegetables & Fruits": "produce", "Seeds for Sowing": "seeds", "Animal Feed": "feed", "Processed & Value-Added": "processed",
};

/* ---------- Admin/Toast ---------- */
let toastTimer;
function toast(title, text = "", action) {
  const el = $("[data-toast]");
  if (!el) return;
  $("[data-toast-title]", el).textContent = title;
  $("[data-toast-text]", el).textContent = text;
  const a = $("[data-toast-action]", el);
  a.hidden = !action;
  if (action) { a.href = action.href; a.textContent = action.label || "View"; }
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 6000);
}

/* ---------- Shell: sidebar, search, log out ---------- */
function initShell() {
  const shell = $("[data-admin-shell]");
  const btn = $("[data-admin-menu]");
  if (shell && btn) {
    const set = (open) => { shell.classList.toggle("is-nav-open", open); btn.setAttribute("aria-expanded", String(open)); };
    btn.addEventListener("click", () => set(!shell.classList.contains("is-nav-open")));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
    document.addEventListener("click", (e) => {
      if (shell.classList.contains("is-nav-open") && !e.target.closest(".admin-sidebar, [data-admin-menu]")) set(false);
    });
  }

  const search = $("#admin-search");
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k" && search) { e.preventDefault(); search.focus(); }
  });

  $$("[data-logout]").forEach((a) => a.addEventListener("click", (e) => {
    sessionStorage.removeItem("sk-admin");
    if (LIVE && hooks.logout) { e.preventDefault(); hooks.logout(); }
  }));
  $$("[data-toast-msg]").forEach((b) => b.addEventListener("click", () => toast("Not available yet", b.dataset.toastMsg)));
  $$("[data-range]").forEach((s) => s.addEventListener("change", () => {
    if (LIVE && hooks.range) return hooks.range(parseInt((s.value.match(/\d+/) || ["30"])[0], 10));
    toast("Sample data", "Connect the database to see figures for other date ranges.");
  }));
}

/* ---------- Admin/Switch ---------- */
function initSwitches() {
  $$('[role="switch"]').forEach((sw) => sw.addEventListener("click", () => {
    sw.setAttribute("aria-checked", String(sw.getAttribute("aria-checked") !== "true"));
    sw.dispatchEvent(new Event("change", { bubbles: true }));
  }));
}

/* ---------- Admin/Table: selection, filters, columns, row menu, CSV ---------- */
function refreshTable(table) {
  const rows = $$("tbody tr", table);
  const visible = rows.filter((r) => !r.hidden);
  const empty = table.parentElement.querySelector("[data-empty]");
  if (empty) empty.hidden = visible.length > 0;
  const card = table.closest(".a-table-card");
  const count = card && $("[data-selected-count]", card);
  if (count) {
    const sel = visible.filter((r) => $("[data-select-row]", r)?.checked).length;
    count.textContent = `${sel} of ${visible.length} row(s) selected.`;
  }
  const all = $("[data-select-all]", table);
  if (all) {
    const boxes = visible.map((r) => $("[data-select-row]", r)).filter(Boolean);
    const n = boxes.filter((b) => b.checked).length;
    all.checked = boxes.length > 0 && n === boxes.length;
    all.indeterminate = n > 0 && n < boxes.length;
  }
}

function applyFilters(id) {
  const table = document.getElementById(id);
  if (!table) return;
  const q = ($(`[data-filter-q="${id}"]`)?.value || "").trim().toLowerCase();
  const cat = $(`[data-filter-cat="${id}"]`)?.value || "";
  const status = $(`[data-filter-status="${id}"]`)?.value || "";
  const type = $(`[data-filter-type="${id}"]`)?.value || "";
  $$("tbody tr", table).forEach((r) => {
    const ok = (!q || r.textContent.toLowerCase().includes(q)) &&
      (!cat || r.dataset.cat === cat) &&
      (!status || r.dataset.status === status) &&
      (!type || r.dataset.type === type);
    r.hidden = !ok;
  });
  refreshTable(table);
}

function setStatus(row, status) {
  row.dataset.status = status;
  const b = $("[data-status]", row);
  if (b) { b.textContent = status; b.className = `a-badge a-badge--${status.toLowerCase()}`; }
}

let openMenu = null;
function closeMenu() { if (openMenu) { openMenu.remove(); openMenu = null; } }

function rowMenu(btn) {
  closeMenu();
  const row = btn.closest("tr");
  const table = btn.closest("table");
  const actions = (table.dataset.actions || "").split(",").filter(Boolean);
  const name = btn.getAttribute("aria-label").replace(/^Actions for /, "");
  const menu = document.createElement("div");
  menu.className = "a-menu";
  menu.setAttribute("role", "menu");
  const items = {
    view: () => row.dataset.href && `<a role="menuitem" href="${esc(row.dataset.href)}" target="_blank" rel="noopener">View on site ↗</a>`,
    replied: () => `<button role="menuitem" type="button" data-act="Replied">Mark as replied</button>`,
    closed: () => `<button role="menuitem" type="button" data-act="Closed">Mark as closed</button>`,
    remove: () => `<button role="menuitem" type="button" class="is-danger" data-act="remove">Remove from list</button>`,
    edit: () => row.dataset.id && `<a role="menuitem" href="product-new.html?id=${encodeURIComponent(row.dataset.id)}">Edit product</a>`,
    toggle: () => row.dataset.id && `<button role="menuitem" type="button" data-act="toggle">${row.dataset.status === "Published" ? "Unpublish (hide from site)" : "Publish on site"}</button>`,
    delete: () => row.dataset.id && `<button role="menuitem" type="button" class="is-danger" data-act="delete">Delete product…</button>`,
  };
  menu.innerHTML = actions.map((a) => items[a] && items[a]()).filter(Boolean).join("");
  if (!menu.innerHTML) return;
  document.body.appendChild(menu);
  const r = btn.getBoundingClientRect();
  menu.style.top = `${r.bottom + window.scrollY + 4}px`;
  menu.style.left = `${Math.max(8, r.right + window.scrollX - menu.offsetWidth)}px`;
  openMenu = menu;
  menu._owner = btn;
  menu.querySelector("a, button")?.focus();

  menu.addEventListener("click", async (e) => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    if (!act) return;
    if (LIVE && hooks.rowAction) {
      closeMenu();
      await hooks.rowAction(act, row, table);
      refreshTable(table);
      return;
    }
    if (act === "remove") {
      const saved = store.get("sk-admin-products", []);
      store.set("sk-admin-products", saved.filter((p) => p.name !== row.dataset.name));
      row.remove();
      toast("Removed from list", `${name} is hidden here until you reload. Sample rows return on reload.`);
    } else {
      setStatus(row, act);
      toast(`Marked as ${act.toLowerCase()}`, name);
    }
    closeMenu();
    refreshTable(table);
    updateProductStats();
  });
  menu.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeMenu(); btn.focus(); } });
}

function exportCsv(id) {
  const table = document.getElementById(id);
  if (!table) return;
  const cell = (el) => `"${el.textContent.trim().replace(/\s+/g, " ").replace(/"/g, '""')}"`;
  const keep = (el) => !el.classList.contains("is-check") && !el.classList.contains("is-menu") && !el.classList.contains("is-hidden");
  const lines = [$$("thead th", table).filter(keep).map(cell).join(",")];
  $$("tbody tr", table).filter((r) => !r.hidden).forEach((r) => lines.push($$("td", r).filter(keep).map(cell).join(",")));
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `sk-group-${id}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function initTables() {
  $$("[data-table]").forEach((table) => {
    table.addEventListener("change", (e) => {
      if (e.target.matches("[data-select-all]")) {
        $$("tbody tr", table).filter((r) => !r.hidden).forEach((r) => {
          const b = $("[data-select-row]", r);
          if (b) { b.checked = e.target.checked; r.classList.toggle("is-selected", b.checked); }
        });
      }
      if (e.target.matches("[data-select-row]")) e.target.closest("tr").classList.toggle("is-selected", e.target.checked);
      refreshTable(table);
    });
    table.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-row-menu]");
      if (btn) { e.stopPropagation(); openMenu && openMenu._owner === btn ? closeMenu() : rowMenu(btn); }
    });
    refreshTable(table);
  });
  document.addEventListener("click", (e) => { if (openMenu && !openMenu.contains(e.target)) closeMenu(); });
  window.addEventListener("resize", closeMenu);

  $$("[data-filter-q], [data-filter-cat], [data-filter-status], [data-filter-type]").forEach((el) => {
    const id = el.dataset.filterQ || el.dataset.filterCat || el.dataset.filterStatus || el.dataset.filterType;
    el.addEventListener("input", () => applyFilters(id));
    el.addEventListener("change", () => applyFilters(id));
  });

  $$("[data-export]").forEach((b) => b.addEventListener("click", () => exportCsv(b.dataset.export)));

  // Columns ⌄
  $$("[data-columns-toggle]").forEach((btn) => {
    const pop = document.getElementById(btn.getAttribute("aria-controls"));
    const table = document.getElementById(pop.dataset.columns);
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      pop.hidden = !pop.hidden;
      btn.setAttribute("aria-expanded", String(!pop.hidden));
    });
    document.addEventListener("click", (e) => { if (!pop.contains(e.target)) { pop.hidden = true; btn.setAttribute("aria-expanded", "false"); } });
    pop.addEventListener("change", (e) => {
      const col = e.target.dataset.colToggle;
      $$(`[data-col="${col}"]`, table).forEach((c) => c.classList.toggle("is-hidden", !e.target.checked));
    });
  });
}

/* ---------- A2 / A4 · Products ---------- */
function productRowHtml(p) {
  const slug = CATEGORY_SLUGS[p.category] || "";
  const img = p.photo || `../assets/img/photos/${CATEGORY_PHOTOS[p.category] || "hero"}.jpg`;
  const specs = p.specs.filter((s) => s.value).map((s) => s.value).join(" · ") || "—";
  return `<tr data-name="${esc(p.name)}" data-cat="${esc(p.category)}" data-status="${p.status}" data-href="../products/${slug}.html">
    <td class="is-check"><input class="a-check" type="checkbox" aria-label="Select ${esc(p.name)}" data-select-row></td>
    <td data-col="0"><span class="a-product-cell"><img src="${esc(img)}" alt="" width="40" height="40"><span>${esc(p.name)}</span></span></td>
    <td data-col="1"><span>${esc(p.category)}</span></td>
    <td data-col="2"><span class="is-small">${esc(specs)}</span></td>
    <td data-col="3"><span class="a-badge a-badge--${p.status.toLowerCase()}" data-status>${p.status}</span></td>
    <td data-col="4"><span class="is-muted">${p.updated === "now" ? "Just now" : esc(new Date(p.updated).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }))}</span></td>
    <td class="is-menu"><button class="a-row-action" type="button" aria-label="Actions for ${esc(p.name)}" data-row-menu>···</button></td>
  </tr>`;
}

function updateProductStats() {
  const table = document.getElementById("products");
  if (!table) return;
  const saved = store.get("sk-admin-products", []);
  const base = 44; // catalogue size in the Figma design (sample rows shown: 8)
  const drafts = saved.filter((p) => p.status === "Draft").length;
  const pub = saved.length - drafts;
  const set = (k, v) => { const el = $(`[data-stat="${k}"]`); if (el) el.textContent = v; };
  set("products", base + saved.length);
  set("published", base + pub);
  set("drafts", drafts);
}

function initProductsPage() {
  const table = document.getElementById("products");
  if (!table || LIVE) return;
  const saved = store.get("sk-admin-products", []);
  const tbody = $("tbody", table);
  saved.slice().reverse().forEach((p) => tbody.insertAdjacentHTML("afterbegin", productRowHtml(p)));
  // Newest saved product is marked "Just now" only right after saving
  updateProductStats();

  const params = new URLSearchParams(location.search);
  const q = params.get("q");
  if (q) { $("#filter-q").value = q; $("#admin-search").value = q; }
  applyFilters("products");

  const savedName = params.get("saved");
  if (savedName) {
    const p = saved.find((x) => x.name === savedName);
    if (p) {
      const live = p.status === "Published";
      toast(live ? "Product published" : "Draft saved", live ? `${p.name} is now live in ${p.category}.` : `${p.name} is saved as a draft and not shown on the site.`,
        live ? { href: `../products/${CATEGORY_SLUGS[p.category]}.html`, label: "View" } : null);
    }
    history.replaceState(null, "", location.pathname);
  }
}

/* ---------- A3 · Add product ---------- */
function initProductForm() {
  const form = $("[data-product-form]");
  if (!form) return;
  const list = $("[data-spec-list]", form);
  const tpl = $("[data-spec-row]", list).cloneNode(true);
  $$("input", tpl).forEach((i) => (i.value = ""));
  let photo = null;
  let photoFile = null;
  form._setPhoto = (url) => { photo = url; $("[data-preview-img]").src = url; };

  const preview = () => {
    $("[data-preview-name]").textContent = form.name.value.trim() || "Product name";
    $("[data-preview-desc]").textContent = form.description.value.trim() || "Short description";
    $("[data-count]").textContent = `${form.description.value.length} / 120`;
    const rows = $$("[data-spec-row]", list).map((r) => ({ label: $('[name="spec_label"]', r).value.trim(), value: $('[name="spec_value"]', r).value.trim() })).filter((s) => s.label || s.value).slice(0, 3);
    $("[data-preview-specs]").innerHTML = rows.map((s) => `<div><dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join("");
    if (!photo) $("[data-preview-img]").src = `../assets/img/photos/${CATEGORY_PHOTOS[form.category.value] || "pulses"}.jpg`;
  };
  form.addEventListener("input", preview);
  form.addEventListener("change", preview);

  $("[data-spec-add]", form).addEventListener("click", () => {
    const row = tpl.cloneNode(true);
    list.appendChild(row);
    $("input", row).focus();
  });
  list.addEventListener("click", (e) => {
    if (!e.target.closest("[data-spec-remove]")) return;
    e.target.closest("[data-spec-row]").remove();
    preview();
  });

  // Photo dropzone
  const zone = $("[data-dropzone]", form);
  const input = $("[data-photo-input]", form);
  const fileBox = $("[data-photo-file]", form);
  const err = $("[data-photo-error]", form);
  const takeFile = (file) => {
    err.textContent = "";
    if (!file) return;
    if (!/^image\/(jpeg|png)$/.test(file.type)) { err.textContent = "Use a JPG or PNG file."; return; }
    if (file.size > 2 * 1024 * 1024) { err.textContent = "That photo is over 2 MB. Please use a smaller file."; return; }
    const reader = new FileReader();
    const previewCard = $(".a-preview__media");
    setLoading(previewCard, true);
    reader.onerror = () => { setLoading(previewCard, false); err.textContent = "That photo could not be read. Please try another file."; };
    reader.onload = () => {
      setLoading(previewCard, false);
      photo = reader.result;
      photoFile = file;
      $("[data-photo-thumb]", fileBox).src = photo;
      $("[data-photo-name]", fileBox).textContent = `${file.name} · ${Math.round(file.size / 1024)} KB`;
      fileBox.hidden = false;
      $("[data-preview-img]").src = photo;
    };
    reader.readAsDataURL(file);
  };
  input.addEventListener("change", () => takeFile(input.files[0]));
  ["dragenter", "dragover"].forEach((t) => zone.addEventListener(t, (e) => { e.preventDefault(); zone.classList.add("is-over"); }));
  ["dragleave", "drop"].forEach((t) => zone.addEventListener(t, () => zone.classList.remove("is-over")));
  zone.addEventListener("drop", (e) => { e.preventDefault(); takeFile(e.dataTransfer.files[0]); });
  $("[data-photo-remove]", form).addEventListener("click", () => { photo = null; photoFile = null; form._photoRemoved = true; input.value = ""; fileBox.hidden = true; preview(); });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const draft = e.submitter && e.submitter.value === "draft";
    const need = draft ? [form.name] : [form.name, form.category, form.description];
    let first = null;
    [form.name, form.category, form.description].forEach((f) => {
      const msg = need.includes(f) && !f.value.trim() ? "Please fill in this field." : "";
      f.setAttribute("aria-invalid", msg ? "true" : "false");
      const el = document.getElementById(f.id + "-error");
      if (el) el.textContent = msg;
      if (msg && !first) first = f;
    });
    if (first) { first.focus(); return; }

    const published = $('[data-switch="published"]').getAttribute("aria-checked") === "true";
    const product = {
      name: form.name.value.trim(),
      category: form.category.value || "Pulses & Lentils",
      description: form.description.value.trim(),
      specs: $$("[data-spec-row]", list).map((r) => ({ label: $('[name="spec_label"]', r).value.trim(), value: $('[name="spec_value"]', r).value.trim() })).filter((s) => s.label || s.value),
      featured: $('[data-switch="featured"]').getAttribute("aria-checked") === "true",
      status: !draft && published ? "Published" : "Draft",
      photo: photo && photo.length < 1500000 ? photo : null, // keep localStorage under its size limit
      updated: new Date().toISOString(),
    };
    if (LIVE && hooks.saveProduct) {
      const buttons = $$('[type="submit"]', form);
      buttons.forEach((b) => (b.disabled = true));
      try {
        await hooks.saveProduct(product, { file: photoFile, removed: Boolean(form._photoRemoved) });
      } catch (error) {
        toast("Could not save", error.message || String(error));
        buttons.forEach((b) => (b.disabled = false));
      }
      return;
    }
    const saved = store.get("sk-admin-products", []);
    store.set("sk-admin-products", [product, ...saved.filter((p) => p.name !== product.name)]);
    const log = store.get("sk-admin-activity", []);
    store.set("sk-admin-activity", [{ event: product.status === "Draft" ? "Draft saved" : "Product added", detail: product.name, at: product.updated }, ...log].slice(0, 50));
    location.href = `products.html?saved=${encodeURIComponent(product.name)}`;
  });

  preview();
}

/* ---------- A10 · Media library ---------- */
function initMedia() {
  const up = $("[data-media-upload]");
  const grid = $("[data-media-grid]");
  if (!up || !grid) return;
  up.addEventListener("change", async () => {
    const files = [...up.files].filter((f) => /^image\/(jpeg|png)$/.test(f.type));
    if (LIVE && hooks.uploadMedia) { await hooks.uploadMedia(files); up.value = ""; return; }
    files.forEach((f) => {
      const url = URL.createObjectURL(f);
      grid.insertAdjacentHTML("afterbegin", `<li><figure class="a-media"><img src="${url}" alt="" data-revoke><figcaption><strong>${esc(f.name)}</strong><span>${Math.round(f.size / 1024)} KB · not saved</span></figcaption></figure></li>`);
    });
    initPhotoLoading(grid);
    if (files.length) toast(`${files.length} photo${files.length > 1 ? "s" : ""} added`, "Shown here until you reload. Connect file storage to keep uploads.");
    up.value = "";
  });
}

/* ---------- A13 · Settings ---------- */
function initSettings() {
  const form = $("[data-settings-form]");
  if (!form) return;
  if (LIVE && hooks.settings) { hooks.settings(form); return; }
  const saved = store.get("sk-admin-settings", {});
  $$("[data-setting]", form).forEach((el) => {
    const key = el.name || el.dataset.switch;
    if (!(key in saved)) return;
    if (el.getAttribute("role") === "switch") el.setAttribute("aria-checked", String(saved[key]));
    else el.value = saved[key];
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = {};
    $$("[data-setting]", form).forEach((el) => {
      const key = el.name || el.dataset.switch;
      data[key] = el.getAttribute("role") === "switch" ? el.getAttribute("aria-checked") === "true" : el.value.trim();
    });
    store.set("sk-admin-settings", data);
    toast("Settings saved", "Saved in this browser. The live website keeps its current details until a server is connected.");
  });
}

/* ---------- A1 · Login ---------- */
function initLogin() {
  const form = $("[data-login-form]");
  if (!form) return;
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    // The code step (two-step sign-in) is checked in admin-live.js
    if (form.dataset.mode === "mfa") { if (LIVE && hooks.login) hooks.login(form); return; }
    let first = null;
    (form.dataset.mode === "reset" ? [form.password] : [form.email, form.password]).forEach((f) => {
      let msg = "";
      if (!f.value.trim()) msg = "Please fill in this field.";
      else if (f.type === "email" && !f.validity.valid) msg = "Please enter a valid email address.";
      f.setAttribute("aria-invalid", msg ? "true" : "false");
      document.getElementById(f.id + "-error").textContent = msg;
      if (msg && !first) first = f;
    });
    if (first) { first.focus(); return; }
    if (LIVE && hooks.login) { hooks.login(form); return; }
    // No server yet: this only remembers the session in this tab.
    sessionStorage.setItem("sk-admin", "1");
    location.href = "index.html";
  });
}

/* ---------- Loading states (Figma A1–A13 · Loading, Web/Skeleton) ----------
   setLoading(region, true) while a region's data is genuinely being fetched,
   setLoading(region, false) as soon as it arrives. Never add a delay. */
function setLoading(region, on) {
  if (!region) return;
  if (on) region.setAttribute("aria-busy", "true");
  else region.removeAttribute("aria-busy");
}
window.SKAdmin = { LIVE, hooks, setLoading, toast, refreshTable, applyFilters, setStatus, initPhotoLoading: (r) => initPhotoLoading(r), esc, $, $$ };

// Photos show the Block skeleton only while they are actually loading
function initPhotoLoading(root = document) {
  $$(".admin-body img:not(.sk-photo)", root).forEach((im) => {
    if (im.complete && im.naturalWidth) return;
    im.classList.add("sk-photo");
    const done = () => {
      im.classList.add("is-loaded");
      if (im.hasAttribute("data-revoke")) URL.revokeObjectURL(im.src);
    };
    im.addEventListener("load", done, { once: true });
    im.addEventListener("error", done, { once: true });
  });
}

// Review aid: ?state=loading shows every data region in its loading look
// (to compare with the "· Loading" frames in Figma). It is never shown otherwise.
function initLoadingPreview() {
  if (new URLSearchParams(location.search).get("state") !== "loading") return;
  $$("[data-loadable]").forEach((r) => setLoading(r, true));
}

document.addEventListener("DOMContentLoaded", () => {
  initShell();
  initSwitches();
  initTables();
  initProductsPage();
  initProductForm();
  initMedia();
  initSettings();
  initLogin();
  initPhotoLoading();
  initLoadingPreview();
});
