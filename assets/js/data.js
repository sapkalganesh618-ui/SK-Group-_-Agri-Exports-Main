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

  /** Insert a form submission into "enquiries" or "quotes". false = no database. */
  async function submit(table, row) {
    const sb = await client();
    if (!sb) return false;
    const { error } = await sb.from(table).insert(row);
    if (error) throw error;
    return true;
  }

  window.SKData = { enabled, client, products, categoryCounts, submit, photoUrl, root };
})();
