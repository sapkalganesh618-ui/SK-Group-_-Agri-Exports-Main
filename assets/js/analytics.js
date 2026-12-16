/* =========================================================
   SK Group — Google Analytics 4 with a cookie banner
   Off until gaMeasurementId is set in config.js.
   GA only loads after the visitor clicks "Accept" (UK GDPR / PECR, EU GDPR).
   Their choice is kept in localStorage; "Cookie settings" in the footer reopens it.
   Events sent: generate_lead (forms), quote_click, whatsapp_click, contact_click.
   ========================================================= */
(function () {
  const id = (window.SK_CONFIG || {}).gaMeasurementId;
  const KEY = "sk-consent";
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.SKTrack = function () {}; // no-op until GA is on

  if (!id) {
    document.querySelectorAll("[data-cookie-settings]").forEach((b) => (b.hidden = true));
    return;
  }

  let loaded = false;
  function loadGA() {
    if (loaded) return;
    loaded = true;
    window.gtag = gtag;
    gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
    gtag("js", new Date());
    gtag("config", id);
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(id);
    document.head.appendChild(s);
    window.SKTrack = (name, params) => gtag("event", name, params || {});
  }

  function banner() {
    if (document.querySelector(".consent")) return;
    const el = document.createElement("div");
    el.className = "consent";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "Cookies");
    el.innerHTML =
      '<p class="consent__text">We use Google Analytics cookies to see which pages buyers read, so we can improve the site. ' +
      'No advertising cookies. <a class="link-inline" href="' + (window.SKData ? window.SKData.root : "") + 'privacy.html">Privacy policy</a></p>' +
      '<div class="consent__actions"><button class="btn btn--secondary btn--sm" type="button" data-consent="denied">Decline</button>' +
      '<button class="btn btn--primary btn--sm" type="button" data-consent="granted">Accept</button></div>';
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add("is-in"));
    el.addEventListener("click", (e) => {
      const v = e.target.closest("[data-consent]")?.dataset.consent;
      if (!v) return;
      try { localStorage.setItem(KEY, v); } catch (err) { /* private mode */ }
      if (v === "granted") loadGA();
      el.classList.remove("is-in");
      setTimeout(() => el.remove(), 300);
    });
  }

  let choice = null;
  try { choice = localStorage.getItem(KEY); } catch (err) { /* private mode */ }
  if (choice === "granted") loadGA();

  document.addEventListener("DOMContentLoaded", () => {
    if (!choice) banner();
    document.querySelectorAll("[data-cookie-settings]").forEach((b) => b.addEventListener("click", () => {
      try { localStorage.removeItem(KEY); } catch (err) { /* private mode */ }
      banner();
    }));
    // Lead and contact events (sent only once GA is on)
    document.addEventListener("click", (e) => {
      const a = e.target.closest("a");
      if (!a) return;
      const href = a.getAttribute("href") || "";
      if (href.includes("quote.html")) window.SKTrack("quote_click", { link_text: a.textContent.trim().slice(0, 60) });
      else if (href.includes("wa.me")) window.SKTrack("whatsapp_click");
      else if (/^(tel|mailto):/.test(href)) window.SKTrack("contact_click", { method: href.split(":")[0] });
    });
  });
})();
