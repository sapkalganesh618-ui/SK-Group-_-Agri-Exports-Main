/* =========================================================
   SK Group — admin pages (Figma A1–A13)
   Built into /admin by tools/build.js. Everything shown is sample data
   from the Figma frames until a backend and analytics are connected.
   ========================================================= */

const fs = require("fs");
const path = require("path");
const { CATEGORIES, icons } = require("./partials");

const ROOT = path.resolve(__dirname, "..");
const P = "../"; // admin pages live one folder down
const plain = (s) => s.replace(/&amp;/g, "&");

/* ---------------------------------------------------------------- shell */
const NAV = [
  { key: "dashboard", href: "index.html", label: "Dashboard" },
  { group: "Insights" },
  { key: "traffic", href: "traffic.html", label: "Traffic" },
  { key: "regions", href: "regions.html", label: "Regions" },
  { key: "activity", href: "activity.html", label: "Activity" },
  { group: "Catalogue" },
  { key: "products", href: "products.html", label: "Products" },
  { key: "categories", href: "categories.html", label: "Categories" },
  { key: "media", href: "media.html", label: "Media library" },
  { group: "Sales" },
  { key: "enquiries", href: "enquiries.html", label: "Enquiries" },
  { key: "quotes", href: "quotes.html", label: "Quotes" },
  { group: "Site" },
  { key: "site", href: `${P}index.html`, label: "View website ↗", external: true },
  { key: "settings", href: "settings.html", label: "Settings" },
];

const head = (title) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title} · SK Group admin</title>
  <meta name="robots" content="noindex, nofollow">
  <meta name="theme-color" content="#0d2818">
${icons(P)}  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Libre+Baskerville&family=Manrope:wght@400;500;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="${P}assets/css/tokens.css">
  <link rel="stylesheet" href="${P}assets/css/base.css">
  <link rel="stylesheet" href="${P}assets/css/admin.css">
  <script src="${P}assets/js/config.js"></script>
  <script src="${P}assets/js/admin-boot.js"></script>
  <script src="${P}assets/js/data.js" defer></script>
  <script src="${P}assets/js/admin.js" defer></script>
  <script src="${P}assets/js/admin-live.js" defer></script>
</head>
`;

const sidebar = (current) => `  <!-- Admin/Section/Sidebar · Theme=Dark -->
  <aside class="admin-sidebar" id="admin-sidebar" aria-label="Admin">
    <a class="admin-sidebar__logo" href="index.html" aria-label="SK Group admin home"><img src="${P}assets/img/brand/logo-horizontal-white.svg" alt="SK Group" width="132" height="35"></a>
    <nav aria-label="Admin sections">
      <ul>
${NAV.map((n) => n.group
    ? `        <li class="admin-sidebar__group">${n.group}</li>`
    : `        <li><a class="admin-nav-item" href="${n.href}"${n.key === current ? ' aria-current="page"' : ""}${n.external ? ' target="_blank" rel="noopener"' : ""}>${n.label}</a></li>`).join("\n")}
      </ul>
    </nav>
    <div class="admin-sidebar__grow"></div>
    <div class="admin-sidebar__user">
      <span class="admin-avatar" aria-hidden="true">SK</span>
      <span class="admin-sidebar__who"><strong>Admin</strong><span>contact@skgrouplimited.com</span></span>
    </div>
    <a class="admin-nav-item" href="login.html" data-logout>Log out</a>
  </aside>
`;

const topbar = () => `    <header class="admin-topbar">
      <button class="a-btn a-btn--outline a-btn--sm admin-topbar__menu" type="button" aria-controls="admin-sidebar" aria-expanded="false" data-admin-menu>Menu</button>
      <form class="admin-topbar__search" role="search" action="products.html" data-admin-search>
        <label class="sr-only" for="admin-search">Search products</label>
        <input class="a-input" id="admin-search" name="q" type="search" placeholder="Search…  ⌘K" autocomplete="off">
      </form>
      <a class="a-btn a-btn--outline a-btn--sm" href="${P}index.html" target="_blank" rel="noopener">View site ↗</a>
    </header>
`;

const titleRow = ({ title, desc, sample, actions = "" }) => `      <div class="admin-title-row">
        <div class="admin-title-row__text">
          <div class="admin-title"><h1>${title}</h1>${sample ? '<span class="admin-sample">Sample data</span>' : ""}</div>
          <p class="admin-title-row__desc">${desc}</p>
        </div>
        <div class="admin-title-row__actions">${actions}</div>
      </div>
`;

const page = ({ key, title, body }) =>
  head(title) +
  `<body class="admin">
  <a class="skip-link" href="#admin-main">Skip to content</a>
  <div class="admin-shell" data-admin-shell>
${sidebar(key)}
    <div class="admin-main">
${topbar()}      <main class="admin-body" id="admin-main">
${body}      </main>
    </div>
  </div>
  <div class="a-toast" role="status" aria-live="polite" hidden data-toast>
    <span class="a-toast__dot" aria-hidden="true">✓</span>
    <span class="a-toast__msg"><strong data-toast-title></strong><span data-toast-text></span></span>
    <a class="a-btn a-btn--outline a-btn--sm" href="#" hidden data-toast-action>View</a>
  </div>
</body>
</html>
`;

/* ---------------------------------------------------------------- blocks */
const stats = (items) => `      <div class="a-stats" data-loadable>
${items.map(([l, v, h, k]) => `        <div class="a-stat"><span class="a-stat__label">${l}</span><span class="a-stat__value"${k ? ` data-stat="${k}"` : ""}>${v}</span><span class="a-stat__hint">${h}</span></div>`).join("\n")}
      </div>
`;

const bars = (title, items, link) => {
  const max = Math.max(...items.map((i) => parseFloat(String(i[1]).replace(/[^0-9.]/g, ""))));
  return `        <section class="a-card" aria-labelledby="${slug(title)}" data-loadable>
          <div class="a-card__header"><h2 class="a-card__title" id="${slug(title)}">${title}</h2>${link ? `<a class="a-link" href="${link[1]}">${link[0]} →</a>` : ""}</div>
          <ul class="a-bars">
${items.map(([l, v]) => { const n = parseFloat(String(v).replace(/[^0-9.]/g, "")); return `            <li class="a-bar"><span class="a-bar__top"><span class="a-bar__label">${l}</span><span class="a-bar__value">${v}</span></span><span class="a-bar__track"><span class="a-bar__fill" style="width:${Math.max(4, Math.round((n / max) * 100))}%"></span></span></li>`; }).join("\n")}
          </ul>
        </section>`;
};
const slug = (s) => plain(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Website traffic line chart (sample series, 30 days)
const VISITORS = [318, 352, 344, 391, 380, 402, 365, 348, 372, 360, 330, 352, 381, 366, 342, 371, 355, 362, 398, 411, 402, 428, 466, 452, 440, 462, 478, 446, 431, 418];
const VIEWS = [1080, 1020, 1100, 1040, 1010, 1095, 1060, 1120, 1070, 990, 1030, 1110, 1065, 1040, 1080, 1050, 1120, 1170, 1110, 1150, 1240, 1190, 1210, 1300, 1260, 1230, 1310, 1240, 1270, 1290];
function chart(title, sub) {
  const W = 680, H = 220, max = 1400;
  const pts = (arr, scale) => arr.map((v, i) => [(i / (arr.length - 1)) * W, H - (v * scale / max) * H]);
  const line = (p) => p.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const vis = pts(VISITORS, 2.2), pv = pts(VIEWS, 1);
  const grid = [0, 1, 2, 3, 4].map((i) => `<line x1="0" x2="${W}" y1="${(H / 4) * i}" y2="${(H / 4) * i}" stroke="#f5f5f4" vector-effect="non-scaling-stroke"/>`).join("");
  return `        <section class="a-card a-chart" aria-labelledby="chart-title" data-loadable>
          <div class="a-card__header">
            <div class="a-card__titles"><h2 class="a-card__title" id="chart-title">${title}</h2><p class="a-card__sub">${sub}</p></div>
            <div class="a-legend" aria-hidden="true"><span><i></i>Visitors</span><span><i class="is-alt"></i>Page views</span></div>
          </div>
          <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Visitors per day rose from about 320 to about 420 over 30 days; page views from about 1,080 to about 1,290.">
            ${grid}
            <path d="${line(vis)} L${W} ${H} L0 ${H} Z" fill="#ecfdf5"/>
            <path d="${line(pv)}" fill="none" stroke="#78716c" stroke-width="1.5" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>
            <path d="${line(vis)}" fill="none" stroke="#133e26" stroke-width="2" vector-effect="non-scaling-stroke"/>
          </svg>
          <div class="a-chart__axis" aria-hidden="true"><span>16 Nov</span><span>23 Nov</span><span>30 Nov</span><span>7 Dec</span><span>14 Dec</span></div>
        </section>`;
}

const badge = (s) => `<span class="a-badge a-badge--${s.toLowerCase()}" data-status>${s}</span>`;
const rowMenu = (label) => `<button class="a-row-action" type="button" aria-label="Actions for ${label}" data-row-menu>···</button>`;

/** Generic Admin/Table. cols: [{label, cls}], rows: [{cells:[], attrs, label}] */
function table({ id, title, cols, rows, check = false, menu = true, filterable = false, footer = true, actions = "" }) {
  const th = (check ? `<th class="is-check" scope="col"><input class="a-check" type="checkbox" aria-label="Select all rows" data-select-all></th>` : "") +
    cols.map((c, i) => `<th scope="col"${c.cls ? ` class="${c.cls}"` : ""} data-col="${i}">${c.label}</th>`).join("") +
    (menu ? `<th class="is-menu" scope="col"><span class="sr-only">Actions</span></th>` : "");
  const tr = rows.map((r) => `            <tr${r.attrs ? " " + r.attrs : ""}>${check ? `<td class="is-check"><input class="a-check" type="checkbox" aria-label="Select ${r.label}" data-select-row></td>` : ""}${r.cells.map((c, i) => `<td${cols[i].cls ? ` class="${cols[i].cls}"` : ""} data-col="${i}">${/^\s*</.test(c) ? c : `<span>${c}</span>`}</td>`).join("")}${menu ? `<td class="is-menu">${rowMenu(r.label)}</td>` : ""}</tr>`).join("\n");
  return `      <section class="a-table-card" data-loadable${title ? ` aria-labelledby="${id}-title"` : ` aria-label="${id}"`}>
${title ? `        <h2 class="a-table-card__title" id="${id}-title">${title}</h2>\n` : ""}        <div class="a-table-wrap">
          <table class="a-table" id="${id}" data-table${filterable ? " data-filterable" : ""}${actions ? ` data-actions="${actions}"` : ""}>
            <thead><tr>${th}</tr></thead>
            <tbody>
${tr}
            </tbody>
          </table>
          <p class="a-empty" hidden data-empty>No rows match these filters.</p>
        </div>
${footer && check ? `        <div class="a-table-footer"><span data-selected-count>0 of ${rows.length} row(s) selected.</span><div class="a-pager"><span data-page-label>Page 1 of 1</span><button class="a-btn a-btn--outline a-btn--sm" type="button" disabled>Previous</button><button class="a-btn a-btn--outline a-btn--sm" type="button" disabled>Next</button></div></div>\n` : ""}      </section>
`;
}

const rangeSelect = `<label class="sr-only" for="range">Date range</label><select class="a-input a-btn--sm" id="range" style="width:auto" data-range><option>Last 30 days</option><option>Last 7 days</option><option>Last 90 days</option></select>`;
const exportBtn = (tableId) => `<button class="a-btn a-btn--outline a-btn--sm" type="button" data-export="${tableId}">Export CSV</button>`;
const statusSelect = (tableId, opts) => `<label class="sr-only" for="${tableId}-status">Status</label><select class="a-input" style="width:auto;min-height:32px" id="${tableId}-status" data-filter-status="${tableId}"><option value="">Status: All</option>${opts.map((o) => `<option>${o}</option>`).join("")}</select>`;

/* ---------------------------------------------------------------- data */
const CAT = Object.fromEntries(CATEGORIES.map((c) => [plain(c.name), c]));
const PRODUCTS = [
  ["Soybean", "oilseeds", "Oilseeds", "Food · Feed · PP · Jumbo"],
  ["Chickpeas", "pulses", "Pulses & Lentils", "Kabuli · Desi"],
  ["Onion", "produce", "Fresh Vegetables & Fruits", "Red · White · Mesh · Jumbo"],
  ["Onion Seeds", "seeds", "Seeds for Sowing", "Germination tested · Retail · Bulk"],
  ["Corn (Maize)", "grains", "Grains & Cereals", "Feed · Milling · PP bags"],
  ["Soybean Meal (DOC)", "feed", "Animal Feed", "Protein 46–48% · PP bags"],
  ["Turmeric", "spices", "Spices", "Finger · Bulb · Powder"],
  ["Dehydrated Onion", "processed", "Processed & Value-Added", "Flakes · Minced · Powder"],
];
const productRow = ([name, img, cat, specs], status = "Published", updated = "2 Dec 2026") => ({
  label: name,
  attrs: `data-name="${name}" data-cat="${cat}" data-status="${status}" data-href="${P}products/${CAT[cat].slug}.html"`,
  cells: [`<span class="a-product-cell"><img src="${P}assets/img/photos/${img}.jpg" alt="" width="40" height="40"><span>${name}</span></span>`, cat.replace(/&/g, "&amp;"), `<span class="is-small">${specs}</span>`, badge(status), `<span class="is-muted">${updated}</span>`],
});

// Real photos in assets/img/photos, with their pixel size and file size
function jpegSize(file) {
  const b = fs.readFileSync(file);
  for (let i = 2; i < b.length;) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1], len = b.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  return [0, 0];
}
const MEDIA = fs.readdirSync(path.join(ROOT, "assets/img/photos")).filter((f) => f.endsWith(".jpg")).map((f) => {
  const full = path.join(ROOT, "assets/img/photos", f);
  const [w, h] = jpegSize(full);
  return { f, w, h, kb: Math.round(fs.statSync(full).size / 1024) };
});

/* ---------------------------------------------------------------- pages */
const pages = [];

// A5 · Dashboard
pages.push({ file: "index.html", key: "dashboard", title: "Dashboard", body:
  titleRow({ title: "Dashboard", sample: true, desc: "Website traffic, enquiries and activity for the last 30 days.", actions: rangeSelect + `<a class="a-btn a-btn--ghost a-btn--sm" href="${P}index.html" target="_blank" rel="noopener">View website ↗</a>` }) +
  stats([["Visitors", "12,480", "+8.2% vs previous 30 days"], ["Page views", "38,920", "3.1 pages per visit"], ["Enquiries", "46", "Contact form and WhatsApp"], ["Quote requests", "21", "From the quote form"]]) +
  `      <div class="a-row a-row--2-1">
${chart("Website traffic", "Visitors per day · last 30 days")}
${bars("Top regions", [["United Kingdom &amp; Europe", "42%"], ["Middle East &amp; GCC", "23%"], ["South-East &amp; East Asia", "17%"], ["Africa", "11%"], ["Other regions", "7%"]], ["Regions", "regions.html"])}
      </div>
      <div class="a-row a-row--2">
${bars("Top pages", [["Home", "9,210"], ["Products", "6,480"], ["Pulses &amp; Lentils", "3,940"], ["Request a quote", "2,310"], ["Contact", "1,870"]], ["Traffic", "traffic.html"])}
        <section class="a-card" aria-labelledby="recent-activity" data-loadable>
          <div class="a-card__header"><h2 class="a-card__title" id="recent-activity">Recent activity</h2><a class="a-link" href="activity.html">Activity →</a></div>
          <ul class="a-activity">
${[["New quote request: Soybean Meal (DOC)", "United Arab Emirates · 12 min ago"], ["New enquiry: Kabuli chickpeas", "United Kingdom · 38 min ago"], ["Product updated: Turmeric", "Admin · 1 h ago"], ["New enquiry: Red onion", "Malaysia · 5 h ago"], ["New quote request: Yellow maize", "Kenya · 7 h ago"]].map(([e, m]) => `            <li><span class="a-activity__text"><span>${e}</span><span class="a-activity__meta">${m}</span></span></li>`).join("\n")}
          </ul>
        </section>
      </div>
` });

// A6 · Traffic
pages.push({ file: "traffic.html", key: "traffic", title: "Traffic", body:
  titleRow({ title: "Traffic", sample: true, desc: "Where visitors come from, what they read and which devices they use.", actions: rangeSelect + exportBtn("top-pages") }) +
  stats([["Visitors", "12,480", "+8.2% vs previous 30 days"], ["Sessions", "15,960", "1.3 sessions per visitor"], ["Avg. time on site", "2m 41s", "+12s vs previous 30 days"], ["Bounce rate", "38%", "−3 pts vs previous 30 days"]]) +
  chart("Visitors and page views", "Per day · last 30 days") + "\n" +
  `      <div class="a-row a-row--2">
${bars("Traffic sources", [["Google search", "48%"], ["Direct", "22%"], ["LinkedIn", "12%"], ["WhatsApp", "10%"], ["Referrals", "8%"]])}
${bars("Devices", [["Desktop", "58%"], ["Mobile", "37%"], ["Tablet", "5%"]])}
      </div>
` + table({ id: "top-pages", title: "Top pages", menu: false,
    cols: [{ label: "Page" }, { label: "Path", cls: "is-mono" }, { label: "Views", cls: "is-num" }, { label: "Avg. time", cls: "is-num is-muted" }],
    rows: [["Home", "/", "9,210", "1m 52s"], ["Products", "/products", "6,480", "2m 10s"], ["Pulses &amp; Lentils", "/products/pulses-lentils", "3,940", "2m 48s"], ["Request a quote", "/quote", "2,310", "3m 05s"], ["Contact", "/contact", "1,870", "1m 34s"], ["Export process", "/export-process", "1,420", "2m 22s"]].map((c) => ({ label: c[0], cells: c })) }) });

// A7 · Regions
pages.push({ file: "regions.html", key: "regions", title: "Regions", body:
  titleRow({ title: "Regions", sample: true, desc: "Visitors and enquiries by region and country.", actions: rangeSelect + exportBtn("top-countries") }) +
  stats([["Countries", "24", "Visited in the last 30 days"], ["Top region", "UK &amp; Europe", "42% of visitors"], ["New countries", "3", "First visits this month"], ["Enquiries from abroad", "92%", "Outside India"]]) +
  `      <div class="a-row a-row--2">
${bars("Visitors by region", [["United Kingdom &amp; Europe", "42%"], ["Middle East &amp; GCC", "23%"], ["South-East &amp; East Asia", "17%"], ["Africa", "11%"], ["Other regions", "7%"]])}
${bars("Enquiries by region", [["United Kingdom &amp; Europe", "18"], ["Middle East &amp; GCC", "13"], ["South-East &amp; East Asia", "8"], ["Africa", "5"], ["Other regions", "2"]])}
      </div>
` + table({ id: "top-countries", title: "Top countries", menu: false,
    cols: [{ label: "Country" }, { label: "Region", cls: "is-muted" }, { label: "Visitors", cls: "is-num" }, { label: "Enquiries", cls: "is-num" }],
    rows: [["United Kingdom", "United Kingdom &amp; Europe", "3,920", "14"], ["United Arab Emirates", "Middle East &amp; GCC", "1,610", "8"], ["Germany", "United Kingdom &amp; Europe", "1,140", "4"], ["Saudi Arabia", "Middle East &amp; GCC", "980", "5"], ["Malaysia", "South-East &amp; East Asia", "860", "3"], ["Netherlands", "United Kingdom &amp; Europe", "720", "2"], ["Vietnam", "South-East &amp; East Asia", "640", "2"], ["Kenya", "Africa", "520", "3"]].map((c) => ({ label: c[0], cells: c })) }) });

// A8 · Activity
const ACTIVITY = [["Quote request", "Soybean Meal (DOC) · Jebel Ali", "United Arab Emirates", "12 min ago", "New"], ["Enquiry", "Kabuli chickpeas", "United Kingdom", "38 min ago", "New"], ["Product updated", "Turmeric · specs edited", "Admin", "1 h ago", "Published"], ["Enquiry", "Red onion", "Malaysia", "5 h ago", "New"], ["Quote request", "Yellow maize · Mombasa", "Kenya", "7 h ago", "New"], ["Product added", "Kabuli Chickpeas 12 mm", "Admin", "Yesterday", "Published"], ["Draft saved", "Jaggery · description", "Admin", "Yesterday", "Draft"], ["Enquiry", "Groundnut kernels", "Saudi Arabia", "2 days ago", "Replied"]];
pages.push({ file: "activity.html", key: "activity", title: "Activity", body:
  titleRow({ title: "Activity", sample: true, desc: "Everything that happened on the website and in the admin, newest first.", actions: `<label class="sr-only" for="activity-type">Event type</label><select class="a-input" style="width:auto;min-height:32px" id="activity-type" data-filter-type="activity"><option value="">All events</option>${[...new Set(ACTIVITY.map((a) => a[0]))].map((t) => `<option>${t}</option>`).join("")}</select>` + exportBtn("activity") }) +
  stats([["Events today", "64", "Visits, forms and admin changes"], ["Form submissions", "9", "Enquiries and quote requests"], ["Admin changes", "4", "Products and settings"], ["Active now", "7", "Visitors on the site"]]) +
  table({ id: "activity", menu: false,
    cols: [{ label: "Event" }, { label: "Detail", cls: "is-small" }, { label: "Region", cls: "is-muted" }, { label: "Time", cls: "is-muted" }, { label: "Type" }],
    rows: ACTIVITY.map(([e, d, r, t, s]) => ({ label: e, attrs: `data-type="${e}"`, cells: [`<strong style="font-weight:500">${e}</strong>`, d, r, t, badge(s)] })) }) });

// A2 / A4 · Products
pages.push({ file: "products.html", key: "products", title: "Products", body:
  titleRow({ title: "Products", desc: "Add, edit and publish the products shown in the website catalogue.", actions: `<a class="a-btn a-btn--default" href="product-new.html">+ Add product</a>` }) +
  stats([["Products", "44", "Across 8 categories", "products"], ["Categories", "8", "Grains to processed goods"], ["Published", "44", "Live on skgrouplimited.com", "published"], ["Drafts", "0", "Not shown on the site", "drafts"]]) +
  `      <div class="a-toolbar">
        <div class="a-toolbar__filters">
          <label class="sr-only" for="filter-q">Filter products</label><input class="a-input" id="filter-q" type="search" placeholder="Filter products…" data-filter-q="products">
          <label class="sr-only" for="filter-cat">Category</label><select class="a-input" id="filter-cat" data-filter-cat="products"><option value="">Category: All</option>${CATEGORIES.map((c) => `<option>${plain(c.name)}</option>`).join("")}</select>
          <label class="sr-only" for="filter-status">Status</label><select class="a-input" id="filter-status" data-filter-status="products"><option value="">Status: All</option><option>Published</option><option>Draft</option></select>
        </div>
        <div class="a-popover-wrap">
          <button class="a-btn a-btn--outline" type="button" aria-expanded="false" aria-controls="cols-menu" data-columns-toggle>Columns ⌄</button>
          <div class="a-popover" id="cols-menu" hidden data-columns="products">
${["Category", "Key specs", "Status", "Updated"].map((c, i) => `            <label><input class="a-check" type="checkbox" checked data-col-toggle="${i + 1}"> ${c}</label>`).join("\n")}
          </div>
        </div>
      </div>
` + table({ id: "products", check: true, filterable: true, actions: "view,remove",
    cols: [{ label: "Product" }, { label: "Category" }, { label: "Key specs" }, { label: "Status" }, { label: "Updated" }],
    rows: PRODUCTS.map((p) => productRow(p)) }) });

// A3 · Add product
const specRow = (l, v) => `            <div class="a-spec-row" data-spec-row>
              <div class="a-field"><label class="a-field__label">Label</label><input class="a-input" name="spec_label" value="${l}" placeholder="e.g. Packing" data-preview-input></div>
              <div class="a-field"><label class="a-field__label">Value</label><input class="a-input" name="spec_value" value="${v}" placeholder="e.g. Bags" data-preview-input></div>
              <button class="a-icon-btn" type="button" aria-label="Remove this row" data-spec-remove>✕</button>
            </div>`;
pages.push({ file: "product-new.html", key: "products", title: "Add product", body:
  titleRow({ title: "Add product", desc: "New products appear in the catalogue as soon as they are published.", actions: `<a class="a-link a-link--muted" href="products.html">← Back to products</a>` }) +
  `      <form class="a-form-cols" novalidate data-product-form>
        <div class="a-form-col">
          <section class="a-card" aria-labelledby="basic-title">
            <div class="a-card__titles"><h2 class="a-card__title a-card__title--sm" id="basic-title">Basic information</h2><p class="a-card__sub">Shown on the product card and the category page.</p></div>
            <div class="a-field a-field--narrow"><label class="a-field__label" for="p-name">Product name *</label><input class="a-input" id="p-name" name="name" required placeholder="e.g. Kabuli Chickpeas 12 mm" data-preview-input><p class="a-field__error" id="p-name-error"></p></div>
            <div class="a-field a-field--narrow"><label class="a-field__label" for="p-cat">Category *</label><select class="a-input" id="p-cat" name="category" required data-preview-input><option value="">Select a category</option>${CATEGORIES.map((c) => `<option>${plain(c.name)}</option>`).join("")}</select><p class="a-field__error" id="p-cat-error"></p></div>
            <div class="a-field"><label class="a-field__label" for="p-desc">Short description * <span class="a-field__hint" data-count>0 / 120</span></label><textarea class="a-input" id="p-desc" name="description" required maxlength="120" placeholder="e.g. Bold Kabuli chickpeas, sortex-cleaned and size-graded." data-preview-input></textarea><p class="a-field__hint">Shown on the product card. Up to 120 characters.</p><p class="a-field__error" id="p-desc-error"></p></div>
          </section>
          <section class="a-card" aria-labelledby="spec-title">
            <div class="a-card__titles"><h2 class="a-card__title a-card__title--sm" id="spec-title">Specifications</h2><p class="a-card__sub">Up to three rows appear on the card, for example Types, Packing, Harvest.</p></div>
            <div class="a-form-col" style="gap:12px" data-spec-list>
${specRow("Size", "")}
${specRow("Packing", "")}
${specRow("Harvest", "")}
            </div>
            <div><button class="a-btn a-btn--outline" type="button" data-spec-add>+ Add row</button></div>
          </section>
          <section class="a-card" aria-labelledby="photo-title">
            <div class="a-card__titles"><h2 class="a-card__title a-card__title--sm" id="photo-title">Photo</h2><p class="a-card__sub">JPG or PNG, 1200 × 800 px recommended, up to 2 MB.</p></div>
            <label class="a-dropzone" data-dropzone>
              <input class="sr-only" type="file" accept="image/jpeg,image/png" data-photo-input>
              <strong>Drag a photo here, or <u>browse</u></strong>
              <span>The photo is cropped to 3 : 2 on the site.</span>
            </label>
            <div class="a-file" hidden data-photo-file><img alt="" data-photo-thumb><span data-photo-name></span><button class="a-link a-link--danger" type="button" data-photo-remove>Remove</button></div>
            <p class="a-field__error" data-photo-error></p>
          </section>
        </div>
        <div class="a-form-col a-form-col--side">
          <section class="a-card" aria-labelledby="publish-title">
            <h2 class="a-card__title a-card__title--sm" id="publish-title">Publish</h2>
            <div class="a-setting"><span class="a-setting__text"><span class="a-setting__label" id="sw-show">Show on website</span><span class="a-setting__hint">Visible in the catalogue</span></span><button class="a-switch" type="button" role="switch" aria-checked="true" aria-labelledby="sw-show" data-switch="published"></button></div>
            <div class="a-setting"><span class="a-setting__text"><span class="a-setting__label" id="sw-feat">Feature on home page</span><span class="a-setting__hint">Adds it to “Export ready”</span></span><button class="a-switch" type="button" role="switch" aria-checked="false" aria-labelledby="sw-feat" data-switch="featured"></button></div>
            <button class="a-btn a-btn--default a-btn--block" type="submit" value="publish">Save &amp; publish</button>
            <button class="a-btn a-btn--outline a-btn--block" type="submit" value="draft" formnovalidate>Save as draft</button>
            <a class="a-btn a-btn--ghost a-btn--block" href="products.html">Cancel</a>
          </section>
          <p class="a-preview-label">Live preview: how the card appears on the site</p>
          <article class="a-preview" aria-label="Card preview" data-loadable>
            <div class="a-preview__media"><img src="${P}assets/img/photos/pulses.jpg" alt="" data-preview-img></div>
            <div class="a-preview__body">
              <h3 class="a-preview__name" data-preview-name>Product name</h3>
              <p class="a-preview__desc" data-preview-desc>Short description</p>
              <dl class="a-preview__specs" data-preview-specs></dl>
              <span class="a-preview__link">Request a quote →</span>
            </div>
          </article>
        </div>
      </form>
` });

// A9 · Categories
pages.push({ file: "categories.html", key: "categories", title: "Categories", body:
  titleRow({ title: "Categories", desc: "The eight catalogue categories and the products inside each.", actions: `<button class="a-btn a-btn--default" type="button" data-toast-msg="Adding a category also needs a new page on the site, so it is done by your developer for now.">+ Add category</button>` }) +
  table({ id: "categories", actions: "view",
    cols: [{ label: "Category" }, { label: "Products", cls: "is-num" }, { label: "Page", cls: "is-mono" }, { label: "Updated", cls: "is-muted" }, { label: "Status" }],
    rows: CATEGORIES.map((c) => ({ label: plain(c.name), attrs: `data-href="${P}products/${c.slug}.html"`, cells: [`<strong style="font-weight:500">${c.name}</strong>`, `${c.count} products`, `/products/${c.slug}`, "2 Dec 2026", badge("Published")] })) }) });

// A10 · Media library
pages.push({ file: "media.html", key: "media", title: "Media library", body:
  titleRow({ title: "Media library", desc: "Photos used on product cards, category pages and the website.", actions: `<label class="a-btn a-btn--default">Upload photos<input class="sr-only" type="file" accept="image/jpeg,image/png" multiple data-media-upload></label>` }) +
  `      <ul class="a-media-grid" data-media-grid data-loadable>
${MEDIA.map((m) => `        <li><figure class="a-media"><img src="${P}assets/img/photos/${m.f}" alt="" loading="lazy"><figcaption><strong>${m.f}</strong><span>${m.w} × ${m.h} · ${m.kb} KB</span></figcaption></figure></li>`).join("\n")}
      </ul>
` });

// A11 · Enquiries
pages.push({ file: "enquiries.html", key: "enquiries", title: "Enquiries", body:
  titleRow({ title: "Enquiries", sample: true, desc: "Messages from the contact form. We reply within 24 hours.", actions: statusSelect("enquiries", ["Open", "Replied", "Closed"]) + exportBtn("enquiries") }) +
  stats([["Open", "12", "Waiting for a reply"], ["Replied", "31", "Last 30 days"], ["Avg. reply time", "3h 20m", "Target: within 24 hours"], ["From abroad", "92%", "Outside India"]]) +
  table({ id: "enquiries", actions: "replied,closed",
    cols: [{ label: "Product of interest" }, { label: "Business email", cls: "is-mono" }, { label: "Country", cls: "is-muted" }, { label: "Received", cls: "is-muted" }, { label: "Status" }],
    rows: [["Kabuli chickpeas", "j•••@importer.co.uk", "United Kingdom", "38 min ago", "Open"], ["Red onion", "p•••@freshtrade.my", "Malaysia", "5 h ago", "Open"], ["Groundnut kernels", "a•••@gulfagro.sa", "Saudi Arabia", "2 days ago", "Replied"], ["Turmeric", "m•••@spicehaus.de", "Germany", "3 days ago", "Replied"], ["Basmati rice", "o•••@foods.ae", "United Arab Emirates", "4 days ago", "Replied"], ["Sesame seeds", "t•••@agri.vn", "Vietnam", "5 days ago", "Closed"]].map(([a, b, c, d, s]) => ({ label: a, attrs: `data-status="${s}"`, cells: [`<strong style="font-weight:500">${a}</strong>`, b, c, d, badge(s)] })) }) });

// A12 · Quotes
pages.push({ file: "quotes.html", key: "quotes", title: "Quotes", body:
  titleRow({ title: "Quotes", sample: true, desc: "Requests from the quote form, with product and destination port.", actions: statusSelect("quotes", ["New", "Replied", "Closed"]) + exportBtn("quotes") }) +
  stats([["New", "5", "Not yet quoted"], ["Quoted", "16", "Last 30 days"], ["Top product", "Soybean Meal (DOC)", "6 requests"], ["Top port", "Jebel Ali", "4 requests"]]) +
  table({ id: "quotes", actions: "replied,closed",
    cols: [{ label: "Product" }, { label: "Destination port" }, { label: "Country", cls: "is-muted" }, { label: "Received", cls: "is-muted" }, { label: "Status" }],
    rows: [["Soybean Meal (DOC)", "Jebel Ali", "United Arab Emirates", "12 min ago", "New"], ["Yellow maize", "Mombasa", "Kenya", "7 h ago", "New"], ["Kabuli chickpeas", "Felixstowe", "United Kingdom", "1 day ago", "Replied"], ["Red onion", "Port Klang", "Malaysia", "2 days ago", "Replied"], ["Turmeric finger", "Hamburg", "Germany", "4 days ago", "Replied"], ["Groundnut kernels", "Jeddah", "Saudi Arabia", "6 days ago", "Closed"]].map(([a, b, c, d, s]) => ({ label: a, attrs: `data-status="${s}"`, cells: [`<strong style="font-weight:500">${a}</strong>`, b, c, d, badge(s)] })) }) });

// A13 · Settings
const sField = (id, label, value, type = "text") => `            <div class="a-field a-field--narrow"><label class="a-field__label" for="${id}">${label}</label><input class="a-input" id="${id}" name="${id}" type="${type}" value="${value}" data-setting></div>`;
const sSwitch = (id, label, hint, on) => `          <div class="a-setting"><span class="a-setting__text"><span class="a-setting__label" id="${id}-l">${label}</span><span class="a-setting__hint">${hint}</span></span><button class="a-switch" type="button" role="switch" aria-checked="${on}" aria-labelledby="${id}-l" data-switch="${id}" data-setting></button></div>`;
pages.push({ file: "settings.html", key: "settings", title: "Settings", body:
  titleRow({ title: "Settings", desc: "Company details shown on the website and how visitor data is tracked.", actions: `<button class="a-btn a-btn--default" type="submit" form="settings-form">Save changes</button>` }) +
  `      <form class="a-form-col" id="settings-form" novalidate data-settings-form>
        <section class="a-card" aria-labelledby="company-title">
          <h2 class="a-card__title" id="company-title">Company details</h2>
          <div class="a-fields">
${sField("company", "Company name", "SK Group")}
${sField("email", "Contact email", "contact@skgrouplimited.com", "email")}
${sField("phone_uk", "Phone · UK", "+44 7570294306", "tel")}
${sField("phone_in", "Phone · India", "+91 9527897131", "tel")}
${sField("office_uk", "Office · UK", "Birmingham, UK")}
${sField("office_in", "Office · India", "Pune, India")}
          </div>
        </section>
        <section class="a-card" aria-labelledby="tracking-title">
          <h2 class="a-card__title" id="tracking-title">Analytics &amp; tracking</h2>
${sSwitch("track_views", "Track page views", "Counts visits and pages read for the Dashboard and Traffic pages.", true)}
${sSwitch("track_regions", "Track visitor regions", "Uses country from the visitor IP address, never the exact location.", true)}
${sSwitch("log_admin", "Log admin activity", "Shows product and settings changes on the Activity page.", true)}
${sSwitch("cookie_banner", "Cookie consent banner", "Ask visitors before analytics cookies are set.", true)}
${sSwitch("email_enquiries", "Email me new enquiries", "Send each new enquiry and quote request to contact@skgrouplimited.com.", true)}
        </section>
      </form>
` });

// A1 · Login (no shell)
const login = head("Sign in") + `<body class="admin">
  <main class="admin-login">
    <form class="admin-login__card" novalidate data-login-form>
      <img src="${P}assets/img/brand/logo-horizontal-dark.svg" alt="SK Group" width="150" height="40">
      <div class="admin-login__intro">
        <h1>Sign in to SK Group admin</h1>
        <p>Manage the products shown on skgrouplimited.com.</p>
      </div>
      <div class="a-field"><label class="a-field__label" for="login-email">Email *</label><input class="a-input" id="login-email" name="email" type="email" autocomplete="username" required placeholder="admin@skgrouplimited.com"><p class="a-field__error" id="login-email-error"></p></div>
      <div class="a-field"><span class="a-field__label"><label for="login-password">Password *</label><a class="a-link" href="mailto:contact@skgrouplimited.com?subject=Admin%20password%20reset">Forgot password?</a></span><input class="a-input" id="login-password" name="password" type="password" autocomplete="current-password" required placeholder="••••••••••"><p class="a-field__error" id="login-password-error"></p></div>
      <div class="admin-mfa" data-mfa hidden>
        <div class="admin-mfa__setup" data-mfa-setup hidden>
          <ol class="admin-mfa__steps">
            <li>Install an authenticator app on your phone, such as Google Authenticator or Microsoft Authenticator.</li>
            <li>In the app, tap <strong>+</strong> and scan this QR code.</li>
            <li>Enter the 6-digit code the app shows.</li>
          </ol>
          <img class="admin-mfa__qr" data-mfa-qr alt="QR code to add SK Group admin to your authenticator app" width="180" height="180">
          <p class="admin-mfa__secret">Can't scan? Enter this key in the app: <code data-mfa-secret></code></p>
        </div>
        <div class="a-field"><label class="a-field__label" for="login-code">6-digit code *</label><input class="a-input admin-mfa__code" id="login-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]*" maxlength="7" placeholder="123 456"><p class="a-field__error" id="login-code-error"></p></div>
        <a class="a-link a-link--muted" href="login.html" data-mfa-cancel>Use a different account</a>
      </div>
      <button class="a-btn a-btn--default a-btn--block" type="submit">Sign in</button>
      <p class="admin-login__note">Preview build: sign-in is not connected to a server yet, so any email and password opens the admin with sample data.</p>
      <a class="a-link a-link--muted" href="${P}index.html">← Back to website</a>
    </form>
  </main>
</body>
</html>
`;

module.exports = function buildAdmin(write) {
  fs.mkdirSync(path.join(ROOT, "admin"), { recursive: true });
  write("admin/login.html", login);
  console.log("built   admin/login.html");
  for (const pg of pages) {
    write("admin/" + pg.file, page(pg));
    console.log("built   admin/" + pg.file);
  }
};
