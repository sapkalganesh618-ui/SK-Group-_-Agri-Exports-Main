/* =========================================================
   SK Group — motion layer (public pages only, never the admin)
   GSAP 3.13 (ScrollTrigger, SplitText, DrawSVG) + Lenis smooth scroll.
     · Lenis smooth scrolling, synced to ScrollTrigger
     · Home intro: the SK logo draws itself, then lifts away (once per visit)
     · Page transitions: a forest-green curtain between internal pages
     · Hero text split into lines that rise in; hero parallax and fade on scroll
     · Section headings rise line by line as they scroll into view
     · .reveal blocks fade up in batches; photos open up (Apple-style clip + scale scrub)
     · Category tiles tilt to the pointer; primary buttons are magnetic
     · Scroll progress bar
   Everything is skipped when the visitor asks for reduced motion.
   Other code can call SKMotion.refresh(container) after adding content.
   ========================================================= */
(function () {
  const d = document.documentElement;
  const reduce = d.classList.contains("reduce-motion");
  const g = window.gsap;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  window.SKMotion = { refresh() {}, lenis: null };

  if (!g || reduce) {
    d.classList.add("motion-ready");
    d.classList.remove("intro-on", "is-entering", "hero-hold");
    return;
  }

  d.classList.add("motion-ready");
  const plugins = [window.ScrollTrigger, window.SplitText, window.DrawSVGPlugin].filter(Boolean);
  g.registerPlugin(...plugins);
  const ST = window.ScrollTrigger;
  const Split = window.SplitText;
  g.defaults({ ease: "power3.out", duration: 1 });

  /* ---------- Lenis smooth scroll ---------- */
  let lenis = null;
  if (window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.1, smoothWheel: true, wheelMultiplier: 1 });
    window.SKMotion.lenis = lenis;
    if (ST) lenis.on("scroll", ST.update);
    g.ticker.add((t) => lenis.raf(t * 1000));
    g.ticker.lagSmoothing(0);
    // In-page anchors scroll smoothly (skip link keeps its native jump + focus)
    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="#"]:not(.skip-link)');
      if (!a || a.getAttribute("href").length < 2) return;
      const target = document.querySelector(a.getAttribute("href"));
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target, { offset: -96, duration: 1.2 });
    });
    // Mobile menu: stop smooth scroll while it is open
    const nav = document.querySelector("[data-nav]");
    if (nav) {
      nav.querySelector(".nav__menu")?.setAttribute("data-lenis-prevent", "");
      new MutationObserver(() => (nav.classList.contains("is-open") ? lenis.stop() : lenis.start()))
        .observe(nav, { attributes: true, attributeFilter: ["class"] });
    }
  }

  /* ---------- Scroll progress ---------- */
  if (ST) {
    const bar = document.createElement("div");
    bar.className = "scroll-progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
    g.to(bar, { scaleX: 1, ease: "none", scrollTrigger: { start: 0, end: "max", scrub: 0.3 } });
  }

  /* ---------- Page transitions ---------- */
  const curtain = document.createElement("div");
  curtain.className = "curtain";
  curtain.setAttribute("aria-hidden", "true");
  curtain.innerHTML = '<span class="curtain__mark"></span>';
  document.body.appendChild(curtain);

  let entering = Promise.resolve();
  if (d.classList.contains("is-entering")) {
    g.set(curtain, { yPercent: 0, autoAlpha: 1 });
    d.classList.remove("is-entering");
    entering = new Promise((res) => g.to(curtain, { yPercent: -100, duration: 0.8, ease: "power4.inOut", delay: 0.05, onComplete: () => { g.set(curtain, { autoAlpha: 0 }); res(); } }));
  } else {
    g.set(curtain, { yPercent: 100, autoAlpha: 0 });
  }

  const isInternal = (a) => {
    if (!a || a.target === "_blank" || a.hasAttribute("download") || a.dataset.noTransition !== undefined) return false;
    const href = a.getAttribute("href") || "";
    if (!href || href.startsWith("#") || /^(mailto|tel|https?:\/\/wa\.me)/.test(href)) return false;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return false;
    if (url.pathname === location.pathname && url.search === location.search) return false; // same page / hash
    return /(\.html|\/)$/.test(url.pathname);
  };
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest("a");
    if (!isInternal(a)) return;
    e.preventDefault();
    const go = () => { try { sessionStorage.setItem("sk-curtain", "1"); } catch (err) { /* ignore */ } location.href = a.href; };
    g.set(curtain, { yPercent: 100, autoAlpha: 1 });
    g.to(curtain, { yPercent: 0, duration: 0.6, ease: "power4.inOut", onComplete: go });
    setTimeout(go, 900); // never block navigation on an animation
  });
  // Back/forward from the page cache: make sure the curtain is not left covering the page
  window.addEventListener("pageshow", (e) => { if (e.persisted) g.set(curtain, { yPercent: 100, autoAlpha: 0 }); });

  /* ---------- Home intro: logo draws itself ---------- */
  function runIntro() {
    const intro = document.querySelector(".intro");
    if (!intro || !d.classList.contains("intro-on")) { intro?.remove(); return Promise.resolve(); }
    try { sessionStorage.setItem("sk-intro", "1"); } catch (err) { /* ignore */ }
    lenis?.stop();
    const mono = intro.querySelector(".intro__mono");
    const leaf = intro.querySelector(".intro__leaf");
    const word = intro.querySelector(".intro__word");
    const tag = intro.querySelector(".intro__tag");
    return new Promise((res) => {
      const finish = () => { intro.remove(); d.classList.remove("intro-on"); lenis?.start(); res(); };
      const tl = g.timeline({ defaults: { ease: "power2.inOut" }, onComplete: finish });
      if (window.DrawSVGPlugin) tl.fromTo(mono, { drawSVG: "0%" }, { drawSVG: "100%", duration: 1.1 });
      else tl.from(mono, { opacity: 0, duration: 0.6 });
      tl.to(mono, { fillOpacity: 1, strokeOpacity: 0, duration: 0.45 }, "-=0.25")
        .fromTo(leaf, { scale: 0, rotate: -40, transformOrigin: "0% 100%" }, { scale: 1, rotate: 0, fillOpacity: 1, duration: 0.7, ease: "back.out(2)" }, "-=0.35")
        .fromTo(word, { y: 10, fillOpacity: 0 }, { y: 0, fillOpacity: 1, duration: 0.6, ease: "power3.out" }, "-=0.35")
        .from(tag, { y: 12, autoAlpha: 0, duration: 0.5, ease: "power3.out" }, "-=0.3")
        .to(intro.querySelector(".intro__mark"), { y: -40, autoAlpha: 0, duration: 0.6, ease: "power3.in" }, "+=0.25")
        .to(intro, { yPercent: -100, duration: 0.9, ease: "power4.inOut" }, "-=0.25");
      const skip = () => tl.timeScale(5);
      intro.addEventListener("click", skip, { once: true });
      window.addEventListener("keydown", skip, { once: true });
    });
  }

  /* ---------- Text: split headings ---------- */
  const splitLines = (el, vars, trigger) => {
    if (!Split) return g.from(el, { y: 40, autoAlpha: 0, ...vars, scrollTrigger: trigger });
    return Split.create(el, {
      type: "lines", mask: "lines", linesClass: "split-line", autoSplit: true,
      onSplit: (self) => g.from(self.lines, { yPercent: 110, duration: 1.1, ease: "expo.out", stagger: 0.09, ...vars, scrollTrigger: trigger }),
    });
  };

  /* ---------- Hero ----------
     The hero is held invisible (html.hero-hold) until its start states are set,
     so it never flashes in before animating. */
  function heroIn() {
    const hero = document.querySelector("main > .hero, main > .cat-hero");
    if (!hero) { d.classList.remove("hero-hold"); return; }
    const title = hero.querySelector("h1");
    const rest = [...hero.querySelectorAll(".hero__content > *, .cat-hero__text > *")].filter((el) => el !== title);
    const tl = g.timeline({ delay: 0.05 });
    // fromTo with explicit end values: the held (opacity 0) state must not be read as the target
    tl.fromTo(rest, { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.9, stagger: 0.08, clearProps: "transform,opacity,visibility" }, 0.2);
    if (title && Split) {
      Split.create(title, { type: "lines", mask: "lines", linesClass: "split-line", autoSplit: true,
        onSplit: (self) => g.from(self.lines, { yPercent: 110, duration: 1.2, ease: "expo.out", stagger: 0.1, delay: 0.05 }) });
    } else if (title) {
      tl.from(title, { y: 40, autoAlpha: 0 }, 0);
    }
    const photo = hero.querySelector(".cat-hero__photo");
    if (photo) {
      g.fromTo(photo, { clipPath: "inset(100% 0% 0% 0% round 16px)", scale: 1.15 },
        { clipPath: "inset(0% 0% 0% 0% round 16px)", scale: 1, duration: 1.4, ease: "expo.out", delay: 0.1 });
      if (ST) g.to(photo, { yPercent: 8, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
    }
    d.classList.remove("hero-hold");
    if (ST && hero.classList.contains("hero")) {
      // Apple-style: the background drifts slower than the page, the text lifts and fades away
      g.fromTo(hero, { "--hero-y": "50%" }, { "--hero-y": "85%", ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom top", scrub: true } });
      g.to(hero.querySelector(".hero__content"), { y: -90, autoAlpha: 0.15, ease: "none", scrollTrigger: { trigger: hero, start: "top top", end: "bottom 15%", scrub: true } });
    }
  }

  /* ---------- Scroll scenes ---------- */
  const done = new WeakSet();
  function scenes(root = document) {
    if (!ST) { root.querySelectorAll(".reveal").forEach((r) => r.classList.add("is-visible")); return; }
    const fresh = (sel) => g.utils.toArray(root.querySelectorAll(sel)).filter((el) => !done.has(el) && done.add(el));

    // Section headings: lines rise in
    fresh("main section:not(.hero):not(.cat-hero) h2").forEach((h) =>
      splitLines(h, {}, { trigger: h, start: "top 88%", once: true }));

    // Blocks fade up, in batches
    const reveals = fresh(".reveal");
    if (reveals.length) {
      g.set(reveals, { autoAlpha: 0, y: 48 });
      ST.batch(reveals, {
        start: "top 92%", once: true,
        onEnter: (batch) => g.to(batch, { autoAlpha: 1, y: 0, duration: 1, stagger: 0.08, overwrite: "auto" }),
      });
    }

    // Photos open up as they scroll in (clip + scale scrub)
    fresh(".process__photo, .media-split__photo, .feature__photo, .buyer-card__photo, .product-card__media img").forEach((img) => {
      g.fromTo(img, { clipPath: "inset(10% 8% 10% 8% round 16px)", scale: 1.14 },
        { clipPath: "inset(0% 0% 0% 0% round 16px)", scale: 1, ease: "none", scrollTrigger: { trigger: img, start: "top 98%", end: "top 40%", scrub: 0.6 } });
    });

    // Dark media cards grow to full size; their photo drifts
    fresh(".media-card").forEach((card) => {
      g.fromTo(card, { scale: 0.93 }, { scale: 1, ease: "none", scrollTrigger: { trigger: card, start: "top bottom", end: "top 35%", scrub: 0.6 } });
      const ph = card.querySelector("img");
      if (ph) g.fromTo(ph, { yPercent: -6, scale: 1.12 }, { yPercent: 6, scale: 1.12, ease: "none", scrollTrigger: { trigger: card, start: "top bottom", end: "bottom top", scrub: true } });
    });

    // Tile photos zoom out gently while the grid scrolls
    fresh(".tile__photo").forEach((ph) =>
      g.fromTo(ph, { scale: 1.18 }, { scale: 1, ease: "none", scrollTrigger: { trigger: ph.closest(".tile"), start: "top bottom", end: "bottom 30%", scrub: true } }));

    // Decorative rings drift
    fresh(".geo--ring").forEach((r) =>
      g.to(r, { yPercent: -30, rotate: 25, ease: "none", scrollTrigger: { trigger: r.parentElement, start: "top bottom", end: "bottom top", scrub: true } }));

    // Process steps: numbers count in
    fresh(".step__num").forEach((n) => {
      const v = parseInt(n.textContent, 10);
      if (!v) return;
      const o = { v: 0 };
      g.to(o, { v, duration: 1.2, ease: "power2.out", snap: { v: 1 }, scrollTrigger: { trigger: n, start: "top 90%", once: true },
        onUpdate: () => (n.textContent = String(Math.round(o.v)).padStart(2, "0")) });
    });

    if (fine) hovers(root);
  }

  /* ---------- Hover ---------- */
  function hovers(root) {
    // Magnetic buttons
    root.querySelectorAll(".btn--primary, .nav__cta, .icon-btn--outline").forEach((b) => {
      if (b.dataset.mag) return;
      b.dataset.mag = "1";
      const x = g.quickTo(b, "x", { duration: 0.5, ease: "power3.out" });
      const y = g.quickTo(b, "y", { duration: 0.5, ease: "power3.out" });
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        x((e.clientX - r.left - r.width / 2) * 0.25);
        y((e.clientY - r.top - r.height / 2) * 0.35);
      });
      b.addEventListener("pointerleave", () => { x(0); y(0); });
    });
    // Category tiles tilt toward the pointer
    root.querySelectorAll(".tile").forEach((t) => {
      if (t.dataset.tilt) return;
      t.dataset.tilt = "1";
      g.set(t, { transformPerspective: 900 });
      const rx = g.quickTo(t, "rotationX", { duration: 0.6, ease: "power3.out" });
      const ry = g.quickTo(t, "rotationY", { duration: 0.6, ease: "power3.out" });
      t.addEventListener("pointermove", (e) => {
        const r = t.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - 0.5) * 8);
        rx(-((e.clientY - r.top) / r.height - 0.5) * 8);
      });
      t.addEventListener("pointerleave", () => { rx(0); ry(0); });
    });
    // Product cards lift slightly further toward the pointer
    root.querySelectorAll(".product-card, .feature-row, .index-row").forEach((c) => {
      if (c.dataset.lift) return;
      c.dataset.lift = "1";
      c.addEventListener("pointerenter", () => g.to(c, { y: -4, duration: 0.4 }));
      c.addEventListener("pointerleave", () => g.to(c, { y: 0, duration: 0.5 }));
    });
  }

  window.SKMotion.refresh = (root) => { scenes(root || document); ST && ST.refresh(); };

  /* ---------- Start ----------
     Any error here must never leave content hidden: rescue() shows everything. */
  function rescue(err) {
    console.error("Motion layer stopped:", err);
    document.querySelectorAll(".reveal").forEach((r) => { r.classList.add("is-visible"); r.style.opacity = ""; r.style.visibility = ""; r.style.transform = ""; });
    document.querySelector(".intro")?.remove();
    d.classList.remove("hero-hold", "intro-on", "is-entering");
    g.set(curtain, { autoAlpha: 0 });
    lenis?.start();
  }
  document.addEventListener("DOMContentLoaded", () => {
    const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
    Promise.all([runIntro(), entering]).then(() => heroIn()).catch(rescue);
    fonts.then(() => { scenes(); ST && ST.refresh(); }).catch(rescue);
  });
})();
