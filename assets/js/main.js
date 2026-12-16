/* =========================================================
   SK Group — site script
   Content data + behaviour for the shared components.
   ========================================================= */

const SK = {
  categories: [
    { name: "Grains & Cereals",        count: 6, img: "grains",    href: "products/grains-cereals.html" },
    { name: "Pulses & Lentils",        count: 5, img: "pulses",    href: "products/pulses-lentils.html" },
    { name: "Oilseeds",                count: 5, img: "oilseeds",  href: "products/oilseeds.html" },
    { name: "Spices",                  count: 5, img: "spices",    href: "products/spices.html" },
    { name: "Fresh Vegetables & Fruits", count: 7, img: "produce", href: "products/fresh-produce.html" },
    { name: "Seeds for Sowing",        count: 3, img: "seeds",     href: "products/seeds.html" },
    { name: "Animal Feed",             count: 9, img: "feed",      href: "products/animal-feed.html" },
    { name: "Processed & Value-Added", count: 4, img: "processed", href: "products/processed.html" },
  ],

  featured: [
    { cat: "Pulses",        name: "Chickpeas",    img: "pulses",  href: "products/pulses-lentils.html",
      meta: "Kabuli · Desi  ·  Bags  ·  Feb – Apr" },
    { cat: "Fresh produce", name: "Onion",        img: "produce", href: "products/fresh-produce.html",
      meta: "Red · White  ·  Mesh · Jute · Jumbo bags  ·  Mar – May" },
    { cat: "Grains",        name: "Corn (Maize)", img: "grains",  href: "products/grains-cereals.html",
      meta: "Feed · Milling  ·  PP bags · Bulk  ·  Sep – Oct / Mar – Apr" },
    { cat: "Seeds",         name: "Onion Seeds",  img: "seeds",   href: "products/seeds.html",
      meta: "Germination & purity  ·  Retail packs · Bulk  ·  Phytosanitary certificate" },
  ],

  steps: [
    { title: "Enquiry",             desc: "Product, grade and destination port, by form, email or WhatsApp." },
    { title: "Quote & sample",      desc: "A reply within 24 hours; a pre-shipment sample on request." },
    { title: "Sourcing & QC",       desc: "Grower-direct lots, inspected for moisture and purity." },
    { title: "Packing & documents", desc: "Packed to your brief, with the full export document set." },
    { title: "Shipping",            desc: "FCL or LCL from Mundra, JNPT or Chennai." },
  ],
};

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const img = (name) => `assets/img/photos/${name}.jpg`;

/* ---------- Component templates ---------- */

// Web/Category Tile
const tileTpl = (c) => `
  <li class="reveal">
    <a class="tile" href="${c.href}">
      <img class="tile__photo" src="${img(c.img)}" alt="" loading="lazy">
      <span class="tile__text">
        <span class="t-label tile__count">${c.count} products</span>
        <span class="tile__name">${esc(c.name)}</span>
      </span>
      <span class="icon-btn" aria-hidden="true">↗</span>
    </a>
  </li>`;

// Web/Item/Feature Row
const featureRowTpl = (f) => `
  <li>
    <a class="feature-row" href="${f.href}">
      <img class="feature-row__photo" src="${f.src || img(f.img)}" alt="" loading="lazy">
      <span class="feature-row__text">
        <span class="t-label feature-row__cat">${esc(f.cat)}</span>
        <span class="t-title">${esc(f.name)}</span>
        <span class="feature-row__meta">${esc(f.meta)}</span>
      </span>
      <span class="feature-row__arrow" aria-hidden="true">↗</span>
    </a>
  </li>`;

// Web/Item/Step
const stepTpl = (s, i) => `
  <li class="step reveal" style="transition-delay:${i * 70}ms">
    <span class="step__num">${String(i + 1).padStart(2, "0")}</span>
    <h3 class="t-title">${esc(s.title)}</h3>
    <p class="step__desc">${esc(s.desc)}</p>
  </li>`;

function render(selector, items, tpl) {
  const el = document.querySelector(selector);
  if (el) el.innerHTML = items.map(tpl).join("");
}

/* ---------- Behaviour ---------- */

/* ---------- Web/Skeleton: photos ----------
   A photo shows the Block skeleton only while it is actually loading. */
const DARK_PHOTO = ".tile, .media-card, .hero, .cat-hero, .on-dark";
function initPhotoLoading(root = document) {
  root.querySelectorAll('main img[src*="/photos/"]:not(.sk-photo)').forEach((im) => {
    const done = () => im.classList.add("is-loaded");
    if (im.complete && im.naturalWidth) return; // already on screen: no skeleton
    im.classList.add("sk-photo");
    if (im.closest(DARK_PHOTO)) im.classList.add("sk-photo--dark");
    im.addEventListener("load", done, { once: true });
    im.addEventListener("error", done, { once: true });
  });
}

/* ---------- Live catalogue (Supabase) ----------
   When config.js has database keys, the products, counts and the home page
   "Export ready" list come from the database, so changes made in the admin show
   up on the site straight away. Without keys the HTML content stays as it is. */
const prefix = () => (location.pathname.includes("/products/") ? "../" : "");
const plural = (n) => `${n} product${n === 1 ? "" : "s"}`;

function productCardTpl(p) {
  const P = prefix();
  const photo = window.SKData.photoUrl(p.photo_url);
  const specs = (p.specs || []).filter((s) => s && (s.label || s.value)).slice(0, 3)
    .map((s) => `<div class="spec-row spec-row--compact"><dt class="t-label">${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join("");
  const q = encodeURIComponent(p.name);
  return `
  <li class="reveal">
    <article class="product-card">
    ${photo ? `<div class="product-card__media"><img src="${esc(photo)}" alt="${esc(p.name)}" loading="lazy"></div>` : ""}
    <div class="product-card__body">
      ${photo ? `<h3 class="t-title">${esc(p.name)}</h3>` : `<p class="t-label product-card__kicker">Spec sheet</p><h3 class="t-display-sm">${esc(p.name)}</h3>`}
      <p class="product-card__desc">${esc(p.description)}</p>
      ${specs ? `<dl class="product-card__specs">${specs}</dl>` : ""}
      <a class="link-inline" href="${P}quote.html?product=${q}" aria-label="Request a quote for ${esc(p.name)}">Request a quote <span class="btn__arrow" aria-hidden="true">→</span></a>
    </div>
    </article>
  </li>`;
}

const CAT_SHORT = { "grains-cereals": "Grains", "pulses-lentils": "Pulses", oilseeds: "Oilseeds", spices: "Spices", "fresh-produce": "Fresh produce", seeds: "Seeds", "animal-feed": "Animal feed", processed: "Processed" };

async function initLiveCatalogue() {
  const D = window.SKData;
  if (!D || !D.enabled) return;
  const refresh = (el) => {
    initPhotoLoading(el);
    if (!window.gsap) el.querySelectorAll(".reveal").forEach((r) => r.classList.add("is-visible")); // no motion layer: show now
    window.SKMotion && window.SKMotion.refresh(el);
  };

  // Category page: the product grid
  const grid = document.querySelector(".product-grid");
  const slug = location.pathname.includes("/products/") ? location.pathname.split("/").pop().replace(".html", "") : "";
  if (grid && slug) {
    grid.setAttribute("aria-busy", "true");
    try {
      const items = await D.products({ category: slug });
      if (items) {
        grid.innerHTML = items.length ? items.map(productCardTpl).join("") :
          '<li class="product-grid__empty"><p>New products are on the way. <a class="link-inline" href="../contact.html">Ask us</a> for current stock.</p></li>';
        refresh(grid);
      }
    } catch (err) {
      console.warn("Catalogue: kept the products written in the page.", err);
    } finally {
      grid.removeAttribute("aria-busy");
    }
  }

  // Product counts everywhere (nav dropdown, home tiles, products index, category hero)
  try {
    const counts = await D.categoryCounts();
    if (counts) {
      Object.entries(counts).forEach(([s, n]) => {
        document.querySelectorAll(`a[href*="products/${s}.html"]`).forEach((a) =>
          a.querySelectorAll(".t-label, .nav-dropdown__count, .tile__count").forEach((el) => {
            if (/^\s*\d+ products?\s*$/.test(el.textContent)) el.textContent = plural(n);
          }));
      });
      if (slug && counts[slug] !== undefined) {
        const label = document.querySelector(".cat-hero__text .t-label");
        if (label) label.textContent = label.textContent.replace(/\d+ products?/, plural(counts[slug]));
      }
    }
  } catch (err) { console.warn("Catalogue counts:", err); }

  // Home: "Export ready this season" from products marked "Feature on home page"
  const list = document.querySelector("[data-feature-list]");
  const big = document.querySelector(".feature");
  if (list && big) {
    try {
      const feat = await D.products({ featured: true });
      if (feat && feat.length) {
        const [first, ...rest] = feat;
        const photo = (p) => D.photoUrl(p.photo_url) || img(SK.categories.find((c) => c.href.includes(p.category_slug))?.img || "hero");
        big.querySelector(".feature__photo").src = photo(first);
        big.querySelector(".feature__photo").alt = first.name;
        big.querySelector("h3").textContent = first.name;
        big.querySelector(".feature__meta .t-label").textContent = CAT_SHORT[first.category_slug] || "";
        big.querySelector(".feature__desc").textContent = first.description;
        big.querySelector("dl").innerHTML = (first.specs || []).slice(0, 3)
          .map((s) => `<div class="spec-row"><dt class="t-label">${esc(s.label)}</dt><dd>${esc(s.value)}</dd></div>`).join("");
        list.innerHTML = rest.slice(0, 4).map((p) => featureRowTpl({
          cat: CAT_SHORT[p.category_slug] || "", name: p.name, img: null, src: photo(p),
          href: `products/${p.category_slug}.html`,
          meta: (p.specs || []).slice(0, 3).map((s) => s.value).join("  ·  "),
        })).join("");
        refresh(list.parentElement);
      }
    } catch (err) { console.warn("Featured products:", err); }
  }
}

function initNav() {
  const nav = document.querySelector("[data-nav]");
  if (!nav) return;
  const toggle = nav.querySelector("[data-nav-toggle]");

  const setOpen = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    document.body.style.overflow = open ? "hidden" : "";
  };

  toggle.addEventListener("click", () => setOpen(!nav.classList.contains("is-open")));
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
  window.matchMedia("(min-width: 1025px)").addEventListener("change", (e) => { if (e.matches) setOpen(false); });

  const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  // Mark the current page link
  const here = location.pathname.split("/").pop() || "index.html";
  nav.querySelectorAll(".link-nav").forEach((a) => {
    if (a.getAttribute("href") === here) a.setAttribute("aria-current", "page");
  });
}

// Web/Nav Dropdown · Menu=Products
// CSS opens it on :hover / :focus-within. JS adds Escape-to-close and keeps it shut
// until the pointer or focus leaves, so keyboard users can dismiss it.
function initDropdown() {
  document.querySelectorAll(".nav__item--menu").forEach((item) => {
    const link = item.querySelector(":scope > .link-nav");
    const reset = () => item.classList.remove("is-closed");
    item.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      item.classList.add("is-closed");
      link.focus();
      e.stopPropagation();
    });
    item.addEventListener("mouseleave", reset);
    item.addEventListener("focusout", (e) => { if (!item.contains(e.relatedTarget)) reset(); });
  });
}

// Contact + Request a Quote forms.
// Each enquiry is emailed through Web3Forms (action + hidden access_key on the <form>)
// and, when Supabase is configured, also saved for the admin dashboard.
// data-endpoint on the <form> overrides the form service URL.
function initForms() {
  const params = new URLSearchParams(location.search);
  const product = params.get("product");

  document.querySelectorAll("[data-form]").forEach((form) => {
    // Pre-fill product from ?product= (links from product cards)
    const productField = form.querySelector('[name="product"]');
    if (product && productField) {
      if (productField.tagName === "SELECT") {
        const opt = [...productField.options].find((o) => o.value === product || o.textContent === product);
        if (opt) productField.value = opt.value;
      } else {
        productField.value = product;
      }
    }

    const status = form.querySelector("[data-form-status]");
    const setError = (field, msg) => {
      field.setAttribute("aria-invalid", msg ? "true" : "false");
      const err = document.getElementById(field.id + "-error");
      if (err) err.textContent = msg || "";
    };

    form.addEventListener("input", (e) => { if (e.target.matches("[aria-invalid=true]")) setError(e.target, ""); });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      let first = null;
      form.querySelectorAll("[required]").forEach((field) => {
        let msg = "";
        if (!field.value.trim()) msg = "Please fill in this field.";
        else if (field.type === "email" && !field.validity.valid) msg = "Please enter a valid email address.";
        setError(field, msg);
        if (msg && !first) first = field;
      });
      if (first) { first.focus(); return; }
      if (form.querySelector('[name="company_website"]')?.value) return; // honeypot

      const button = form.querySelector('[type="submit"]');
      // Web3Forms: the form carries action="https://api.web3forms.com/submit" and a hidden access_key
      const endpoint = form.dataset.endpoint || (form.querySelector('[name="access_key"]') ? form.getAttribute("action") : "");
      const next = form.dataset.next || "thank-you.html";
      const D = window.SKData;
      if (!endpoint && !(D && D.enabled)) { location.href = next; return; }

      button.disabled = true;
      if (status) status.textContent = "";
      try {
        const val = (n) => (form.querySelector(`[name="${n}"]`)?.value || "").trim() || null;
        // Quote form has a destination port; the contact form does not
        const isQuote = Boolean(form.querySelector('[name="port"]'));
        const tasks = [];

        // 1. Email the enquiry via Web3Forms (or another form service)
        if (endpoint) {
          const data = new FormData(form);
          data.delete("company_website"); // honeypot, already checked above
          data.delete("redirect");        // only for no-JS submits; here we redirect ourselves
          data.set("page", location.pathname);
          tasks.push(
            fetch(endpoint, { method: "POST", body: data, headers: { Accept: "application/json" } })
              .then((res) => res.json().catch(() => ({})).then((json) => {
                if (!res.ok || json.success === false) throw new Error(json.message || res.status);
              }))
          );
        }

        // 2. Save it to the database for the admin dashboard
        if (D && D.enabled) {
          const row = { name: val("name"), email: val("email"), product: val("product"), message: val("message") };
          if (isQuote) row.port = val("port"); else row.page = location.pathname;
          tasks.push(D.submit(isQuote ? "quotes" : "enquiries", row).then((ok) => { if (!ok) throw new Error("Database unavailable"); }));
        }

        // Succeed if at least one channel received the enquiry, so a lead is never lost
        const results = await Promise.allSettled(tasks);
        results.filter((r) => r.status === "rejected").forEach((r) => console.warn("[SK form]", r.reason));
        if (!results.some((r) => r.status === "fulfilled")) throw new Error("No channel accepted the enquiry");

        window.SKTrack && window.SKTrack("generate_lead", { form: isQuote ? "quote" : "contact", product: val("product") || "" });
        location.href = next;
      } catch {
        if (status) status.textContent = "Sorry, that didn't send. Please email contact@skgrouplimited.com or try again.";
        button.disabled = false;
      }
    });
  });
}

// Web/FAQ Item — one open at a time
function initFaq() {
  document.querySelectorAll("[data-faq]").forEach((list) => {
    const single = list.dataset.faq !== "multi";
    list.addEventListener("click", (e) => {
      const btn = e.target.closest(".faq-item__q");
      if (!btn) return;
      const item = btn.parentElement;
      const willOpen = !item.classList.contains("is-open");
      if (!single) {
        item.classList.toggle("is-open", willOpen);
        btn.setAttribute("aria-expanded", String(willOpen));
        return;
      }
      list.querySelectorAll(".faq-item").forEach((it) => {
        it.classList.remove("is-open");
        it.querySelector(".faq-item__q").setAttribute("aria-expanded", "false");
      });
      if (willOpen) {
        item.classList.add("is-open");
        btn.setAttribute("aria-expanded", "true");
      }
    });
  });
}

function initReveal() {
  // With GSAP + ScrollTrigger, motion.js reveals these instead
  if (window.gsap && window.ScrollTrigger && !document.documentElement.classList.contains("reduce-motion")) return;
  const els = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("is-visible"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
  );
  els.forEach((el) => io.observe(el));
}

document.addEventListener("DOMContentLoaded", () => {
  render("[data-tiles]", SK.categories, tileTpl);
  render("[data-feature-list]", SK.featured, featureRowTpl);
  render("[data-steps]", SK.steps, stepTpl);

  // stagger tiles
  document.querySelectorAll("[data-tiles] > li").forEach((li, i) => (li.style.transitionDelay = `${(i % 4) * 70}ms`));

  const year = document.querySelector("[data-year]");
  if (year) year.textContent = new Date().getFullYear();

  initNav();
  initDropdown();
  initFaq();
  initForms();
  initReveal();
  initPhotoLoading();
  initLiveCatalogue();
});
