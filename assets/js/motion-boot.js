/* =========================================================
   SK Group — motion boot (tiny, loads before the page paints)
   Sets the classes that let the intro and the page-transition curtain cover the
   page from the first frame. motion.js takes over from here. If motion.js or
   GSAP never arrive (blocked CDN, old browser), the failsafe below uncovers the
   page after 3 s so no one is ever left on a blank screen.
   ========================================================= */
(function () {
  var d = document.documentElement;
  d.classList.add("js");
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) {
    d.classList.add("reduce-motion");
    return;
  }
  d.classList.add("motion", "hero-hold");
  try {
    // Arriving through a page transition: start covered by the curtain
    if (sessionStorage.getItem("sk-curtain") === "1") {
      sessionStorage.removeItem("sk-curtain");
      d.classList.add("is-entering");
    }
    // Home, first visit this session: logo intro
    var isHome = /(^|\/)(index\.html)?$/.test(location.pathname) && !/\/(admin|products)\//.test(location.pathname);
    if (isHome && !sessionStorage.getItem("sk-intro")) d.classList.add("intro-on");
  } catch (e) { /* storage blocked: no intro, no curtain */ }

  setTimeout(function () {
    if (!d.classList.contains("motion-ready")) d.classList.remove("motion", "intro-on", "is-entering", "hero-hold");
  }, 3000);
})();
