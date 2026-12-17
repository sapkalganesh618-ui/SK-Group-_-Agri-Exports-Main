#!/usr/bin/env node
/* =========================================================
   SK Group — site build
   Usage:  node tools/build.js
   1. Writes the root pages defined in tools/pages.js.
   2. Re-syncs the shared Top Bar, Nav (with Products dropdown) and Footer
      from tools/partials.js into every other page (index, products, products/*),
      and makes sure each page loads base.css.
   3. Writes the admin pages in /admin from tools/admin.js.
   Page bodies of index.html, products.html and products/*.html are edited by hand;
   everything between "<!-- Web/Top Bar" and "<main" and from "<!-- Web/Footer"
   to the end of the file is owned by this script.
   ========================================================= */

const fs = require("fs");
const path = require("path");
const { head, icons, scripts, intro, topbar, nav, footer } = require("./partials");
const pages = require("./pages");

const ROOT = path.resolve(__dirname, "..");
const write = (rel, html) => fs.writeFileSync(path.join(ROOT, rel), html);

// 1. Generated pages
for (const pg of pages) {
  const p = pg.base || "";
  const html =
    head(pg, p) +
    topbar() +
    nav({ p, theme: pg.nav, current: pg.current }) +
    `  <main id="main">\n${pg.body}  </main>\n\n` +
    footer(p);
  write(pg.file, html);
  console.log("built   " + pg.file);
}

// 2. Sync hand-edited pages
const generated = new Set(pages.map((p) => p.file));
const handPages = [
  "index.html",
  "products.html",
  ...fs.readdirSync(path.join(ROOT, "products")).filter((f) => f.endsWith(".html")).map((f) => "products/" + f),
];

for (const rel of handPages) {
  if (generated.has(rel)) continue;
  let html = fs.readFileSync(path.join(ROOT, rel), "utf8");
  const p = rel.includes("/") ? "../" : "";
  const theme = /<header class="nav nav--light"/.test(html) ? "light" : "dark";
  const current = rel === "index.html" ? "" : "products";
  const currentCat = rel.startsWith("products/") ? path.basename(rel, ".html") : "";

  const introAt = html.indexOf("  <!-- Home intro");
  const a = introAt >= 0 ? introAt : html.indexOf("  <!-- Web/Top Bar");
  const b = html.indexOf("  <main");
  const c = html.indexOf("  <!-- Web/Footer");
  if (a < 0 || b < 0 || c < 0) throw new Error("markers missing in " + rel);
  html = html.slice(0, a) + (rel === "index.html" ? intro(p) : "") + topbar() + nav({ p, theme, current, currentCat }) + html.slice(b, c) + footer(p);

  // Head scripts: replace the generated block, or the old single main.js line
  if (html.includes("<!-- scripts ·")) html = html.replace(/  <!-- scripts ·[\s\S]*?<!-- \/scripts -->\n/, scripts(p));
  else html = html.replace(/  <script src="(?:\.\.\/)?assets\/js\/main\.js" defer><\/script>\n/, scripts(p));

  if (!html.includes("assets/css/base.css")) {
    html = html.replace(/(  <link rel="stylesheet" href="((?:\.\.\/)?)assets\/css\/tokens\.css">\n)/, '$1  <link rel="stylesheet" href="$2assets/css/base.css">\n');
  }
  if (!html.includes('rel="icon"')) html = html.replace(/(  <meta name="theme-color"[^\n]*\n)/, (m) => m + icons(p));
  html = html.replace(/href="((?:\.\.\/)?)markets\.html"/g, 'href="$1export-markets.html"');
  write(rel, html);
  console.log("synced  " + rel);
}

// 3. Admin (Figma A1–A13)
require("./admin")(write);

// 4. Catalogue seed for the database
require("./catalog")();

// 5. sitemap.xml + robots.txt (public pages only; admin and thank-you are excluded)
{
  const { SITE, CATEGORIES } = require("./partials");
  const today = new Date().toISOString().slice(0, 10);
  const urls = ["", "products", ...CATEGORIES.map((c) => `products/${c.slug}`), ...pages.filter((p) => !p.noindex).map((p) => p.url)];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${SITE}/${u}</loc><lastmod>${today}</lastmod></url>`).join("\n")}
</urlset>
`;
  write("sitemap.xml", xml);
  write("robots.txt", `User-agent: *\nDisallow: /admin/\nDisallow: /thank-you\n\nSitemap: ${SITE}/sitemap.xml\n`);
  console.log(`seo     sitemap.xml (${urls.length} pages), robots.txt`);
}
