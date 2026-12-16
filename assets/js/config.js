/* =========================================================
   SK Group — site configuration  (the only file you need to edit to go live)
   Leave a value empty to keep that part switched off:
   - no Supabase keys → the site shows the products written in the HTML and the
     admin runs as a preview with sample data;
   - no GA id → no analytics and no cookie banner.
   See docs/LAUNCH.md for where each value comes from.
   ========================================================= */
window.SK_CONFIG = {
  // Supabase → Project Settings → API
    supabaseUrl: "https://fxhltqkjevfzfpfxxxlb.supabase.co",
  supabaseAnonKey: "sb_publishable_IqIDuLmy5HJiJ_27JcoGZQ_Yr_-963Y",   // the "anon public" key (safe in the browser; the database rules protect the data)

  // Google Analytics 4 → Admin → Data streams → Web → Measurement ID
  gaMeasurementId: "",   // e.g. "G-ABC123XYZ9"

   siteUrl: "https://www.skgrouplimited.com",
};
