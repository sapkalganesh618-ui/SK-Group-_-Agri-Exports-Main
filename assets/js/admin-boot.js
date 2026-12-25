/* SK Group admin — runs before the page paints.
   In live mode (database keys in config.js), admin pages stay hidden until
   admin-live.js has confirmed the sign-in, so nothing shows to a signed-out visitor.
   Data is protected by the database rules either way; this only avoids a flash. */
(function () {
  var c = window.SK_CONFIG || {};
  window.SK_ADMIN_PAGE = true; // tells data.js not to count admin visits, wherever the admin folder is
  if (c.supabaseUrl && c.supabaseAnonKey && !/login\.html$/.test(location.pathname)) {
    document.documentElement.classList.add("auth-pending");
  }
})();
