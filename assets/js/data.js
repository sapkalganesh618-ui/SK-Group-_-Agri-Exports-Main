/* =========================================================
   SK Group — data layer (public site + admin)
   Talks to Supabase when assets/js/config.js has keys; otherwise every call
   returns null and the pages keep the content written in their HTML.
   The Supabase library is only downloaded when it is actually needed.
   ========================================================= */
(function () {
  const cfg = window.SK_CONFIG || {};
  const enabled = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey);
  const LIB = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js";
  // Site root, worked out from this script's own URL (works from /, /products/ and /admin/)
  const root = (document.currentScript && document.currentScript.src || "").replace(/assets\/js\/data\.js.*$/, "");

  let clientPromise = null;
  function client() {
    if (!enabled) return Promise.resolve(null);
    if (!clientPromise) {
      clientPromise = new Promise((resolve, reject) => {
        const make = () => resolve(window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
          auth: { persistSession: true, autoRefreshToken: true, storageKey: "sk-admin-auth" },
        }));
        if (window.supabase && window.supabase.createClient) return make();
        const s = document.createElement("script");
        s.src = LIB;
        s.onload = make;
        s.onerror = () => reject(new Error("The database library could not be loaded. Check the connection and try again."));
        document.head.appendChild(s);
      });
    }
    return clientPromise;
  }

  const photoUrl = (p) => (!p ? null : /^(https?:|data:|blob:)/.test(p) ? p : root + p.replace(/^\//, ""));
  const COLS = "id, slug, name, category_slug, description, specs, photo_url, featured, sort, status, updated_at";

  /** Published products, optionally for one category or only the featured ones. null = no database. */
  async function products({ category, featured } = {}) {
    const sb = await client();
    if (!sb) return null;
    let q = sb.from("products").select(COLS).eq("status", "published").order("sort").order("name");
    if (category) q = q.eq("category_slug", category);
    if (featured) q = q.eq("featured", true);
    const { data, error } = await q;
    if (error) throw error;
    return data;
  }

  /** { slug: count } of published products per category. */
  async function categoryCounts() {
    const sb = await client();
    if (!sb) return null;
    const { data, error } = await sb.from("products").select("category_slug").eq("status", "published");
    if (error) throw error;
    return data.reduce((m, r) => ((m[r.category_slug] = (m[r.category_slug] || 0) + 1), m), {});
  }

  /** Estimated country (ISO code) from the browser's time zone, then its language. No IP lookup. */
  const TZ = "London:GB,Dublin:IE,Paris:FR,Berlin:DE,Madrid:ES,Rome:IT,Amsterdam:NL,Brussels:BE,Lisbon:PT,Zurich:CH,Vienna:AT,Stockholm:SE,Oslo:NO,Copenhagen:DK,Helsinki:FI,Warsaw:PL,Prague:CZ,Budapest:HU,Bucharest:RO,Sofia:BG,Athens:GR,Istanbul:TR,Kyiv:UA,Kiev:UA,Moscow:RU,Belgrade:RS,Zagreb:HR,Riga:LV,Vilnius:LT,Tallinn:EE,Luxembourg:LU,Bratislava:SK,Ljubljana:SI,Malta:MT,Nicosia:CY,Dubai:AE,Riyadh:SA,Qatar:QA,Bahrain:BH,Kuwait:KW,Muscat:OM,Baghdad:IQ,Tehran:IR,Amman:JO,Beirut:LB,Damascus:SY,Jerusalem:IL,Tel_Aviv:IL,Aden:YE,Kolkata:IN,Calcutta:IN,Karachi:PK,Dhaka:BD,Colombo:LK,Kathmandu:NP,Katmandu:NP,Thimphu:BT,Kabul:AF,Tashkent:UZ,Almaty:KZ,Singapore:SG,Kuala_Lumpur:MY,Kuching:MY,Jakarta:ID,Makassar:ID,Jayapura:ID,Bangkok:TH,Ho_Chi_Minh:VN,Saigon:VN,Manila:PH,Yangon:MM,Phnom_Penh:KH,Vientiane:LA,Brunei:BN,Hong_Kong:HK,Macau:MO,Shanghai:CN,Urumqi:CN,Taipei:TW,Seoul:KR,Tokyo:JP,Ulaanbaatar:MN,Cairo:EG,Casablanca:MA,Algiers:DZ,Tunis:TN,Tripoli:LY,Khartoum:SD,Lagos:NG,Accra:GH,Abidjan:CI,Dakar:SN,Nairobi:KE,Kampala:UG,Dar_es_Salaam:TZ,Addis_Ababa:ET,Mogadishu:SO,Djibouti:DJ,Kigali:RW,Johannesburg:ZA,Maputo:MZ,Harare:ZW,Lusaka:ZM,Luanda:AO,Kinshasa:CD,Douala:CM,Windhoek:NA,Gaborone:BW,Mauritius:MU,Antananarivo:MG,New_York:US,Chicago:US,Denver:US,Los_Angeles:US,Phoenix:US,Anchorage:US,Honolulu:US,Detroit:US,Toronto:CA,Vancouver:CA,Edmonton:CA,Winnipeg:CA,Halifax:CA,Mexico_City:MX,Cancun:MX,Tijuana:MX,Sao_Paulo:BR,Manaus:BR,Buenos_Aires:AR,Santiago:CL,Lima:PE,Bogota:CO,Caracas:VE,Guayaquil:EC,Montevideo:UY,Asuncion:PY,La_Paz:BO,Panama:PA,Costa_Rica:CR,Guatemala:GT,Havana:CU,Santo_Domingo:DO,Jamaica:JM,Port_of_Spain:TT,Sydney:AU,Melbourne:AU,Brisbane:AU,Perth:AU,Adelaide:AU,Hobart:AU,Darwin:AU,Auckland:NZ,Fiji:FJ"
    .split(",").reduce((m, p) => ((m[p.split(":")[0]] = p.split(":")[1]), m), {});
  function country() {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      const hit = TZ[tz.split("/").pop()];
      if (hit) return hit;
      const lang = (navigator.languages && navigator.languages[0]) || navigator.language || "";
      const m = lang.match(/-([A-Z]{2})\b/i);
      return m ? m[1].toUpperCase() : null;
    } catch (e) { return null; }
  }

  /** Insert a form submission into "enquiries" or "quotes". false = no database. */
  async function submit(table, row) {
    const sb = await client();
    if (!sb) return false;
    const withCountry = Object.assign({ country: country() }, row);
    let { error } = await sb.from(table).insert(withCountry);
    // Database set up before analytics.sql was run has no "country" column: send without it
    if (error && /country/i.test(error.message || "")) ({ error } = await sb.from(table).insert(row));
    if (error) throw error;
    return true;
  }

  /* ---------- Visitor figures for the admin dashboard ----------
     One small request per page view, straight to the database API (no library
     download). Anonymous: a random visitor id and visit id kept in this browser,
     the page, the referring site, an estimated country and the device type.
     Skipped in the admin, for signed-in admins, on local copies and for bots. */
  function trackView() {
    try {
      if (!enabled || /\/admin\//.test(location.pathname) || location.protocol === "file:") return;
      if (/^(localhost|127\.|\[::1\])/.test(location.hostname) || navigator.webdriver) return;
      if (localStorage.getItem("sk-admin-auth")) return;
      const id = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
      let visitor = localStorage.getItem("sk-v");
      if (!visitor) localStorage.setItem("sk-v", (visitor = id()));
      let session = sessionStorage.getItem("sk-s");
      if (!session) sessionStorage.setItem("sk-s", (session = id()));
      let ref = "";
      try { const r = document.referrer && new URL(document.referrer); if (r && r.hostname !== location.hostname) ref = r.hostname.replace(/^www\./, ""); } catch (e) {}
      const ua = navigator.userAgent;
      const device = /iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
        ? "tablet" : /Mobi|iPhone|iPod|Android/i.test(ua) ? "mobile" : "desktop";
      const path = (location.pathname.replace(/index\.html$/, "").replace(/\.html$/, "") || "/").slice(0, 300);
      const headers = { "Content-Type": "application/json", apikey: cfg.supabaseAnonKey, Prefer: "return=minimal" };
      if (!/^sb_/.test(cfg.supabaseAnonKey)) headers.Authorization = "Bearer " + cfg.supabaseAnonKey; // legacy anon key
      fetch(cfg.supabaseUrl.replace(/\/$/, "") + "/rest/v1/page_views", {
        method: "POST", headers, keepalive: true,
        body: JSON.stringify({ visitor, session, path, title: document.title.split(/\s[|·–—-]\s/)[0].slice(0, 200), referrer: ref.slice(0, 200) || null, country: country(), device }),
      }).catch(() => {});
    } catch (e) { /* storage blocked or old browser: just don't count this view */ }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", trackView); else trackView();

  window.SKData = { enabled, client, products, categoryCounts, submit, photoUrl, root, country };
})();
