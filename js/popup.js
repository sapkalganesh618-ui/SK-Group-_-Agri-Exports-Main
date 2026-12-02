/* =========================================================
   SK Group · Email enquiry pop-up
   - Opens on the homepage after a delay (12 s) or 50% scroll,
     whichever comes first.
   - Closing (×, Esc, overlay) hides it for 7 days.
   - Submitting hides it for good on this browser.
   - Email validation, loading, error and success states.
   - Accessible dialog: focus trap, Esc, focus returned on close.
   Settings live as data-* attributes on #sk-enquiry-popup.
   ========================================================= */
(function () {
  "use strict";

  var popup = document.getElementById("sk-enquiry-popup");
  if (!popup) return;

  /* ---------- Settings ---------- */
  var DELAY_MS = parseInt(popup.getAttribute("data-delay"), 10) || 12000;
  var SCROLL_PERCENT = parseInt(popup.getAttribute("data-scroll-percent"), 10) || 50;
  var SNOOZE_DAYS = parseInt(popup.getAttribute("data-snooze-days"), 10) || 7;
  var ENDPOINT = (popup.getAttribute("data-endpoint") || "").trim();
  var ACCESS_KEY = (popup.getAttribute("data-access-key") || "").trim(); // Web3Forms key

  var KEY_DISMISSED = "sk_popup_dismissed_at";   // timestamp of last close
  var KEY_SUBMITTED = "sk_enquiry_submitted";    // "1" once any enquiry is sent

  /* ---------- Elements ---------- */
  var dialog = popup.querySelector(".sk-popup__dialog");
  var form = popup.querySelector("[data-sk-popup-form]");
  var input = form.querySelector('input[name="email"]');
  var honeypot = form.querySelector('input[name="company_website"]');
  var errorEl = popup.querySelector("#sk-popup-error");
  var submitLabel = form.querySelector(".sk-popup__submit-label");
  var formView = popup.querySelector('[data-view="form"]');
  var successView = popup.querySelector('[data-view="success"]');
  var successEmail = popup.querySelector("[data-sk-popup-email]");

  var lastFocused = null;
  var isOpen = false;
  var hasTriedSubmit = false;
  var delayTimer = null;

  /* ---------- Storage helpers (fail safely in private mode) ---------- */
  function store(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  }
  function read(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function remove(key) {
    try { localStorage.removeItem(key); } catch (e) {}
  }

  /* ---------- Should it show? ---------- */
  function isHomepage() {
    if (document.body.getAttribute("data-page") === "home") return true;
    // Works at the site root, in a sub-folder (/skgroup/) and when opened as a file
    var path = window.location.pathname;
    return path === "" || /\/$/.test(path) || /\/index\.html?$/i.test(path);
  }

  function isSnoozed() {
    var at = parseInt(read(KEY_DISMISSED), 10);
    if (!at) return false;
    return Date.now() - at < SNOOZE_DAYS * 24 * 60 * 60 * 1000;
  }

  function hasSubmitted() {
    return read(KEY_SUBMITTED) === "1";
  }

  function canAutoOpen() {
    return isHomepage() && !isSnoozed() && !hasSubmitted();
  }

  /* ---------- Open / close ---------- */
  function open(options) {
    if (isOpen) return;
    // Don't interrupt someone who is typing into another form
    var active = document.activeElement;
    if (!(options && options.force) && active && /^(INPUT|TEXTAREA|SELECT)$/.test(active.tagName) && !popup.contains(active)) {
      delayTimer = setTimeout(function () { open(options); }, 5000);
      return;
    }

    removeTriggers();
    isOpen = true;
    lastFocused = document.activeElement;

    popup.hidden = false;
    document.documentElement.classList.add("sk-popup-lock");
    // Let the browser paint the hidden→visible change, then animate in
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { popup.classList.add("is-open"); });
    });

    setTimeout(function () {
      (successView.hidden ? input : successView).focus({ preventScroll: true });
    }, 50);

    document.addEventListener("keydown", onKeydown);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;

    if (!hasSubmitted()) store(KEY_DISMISSED, String(Date.now()));

    popup.classList.remove("is-open");
    document.removeEventListener("keydown", onKeydown);

    var finish = function () {
      popup.hidden = true;
      document.documentElement.classList.remove("sk-popup-lock");
      if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus({ preventScroll: true });
    };

    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    reduced ? finish() : setTimeout(finish, 300);
  }

  /* ---------- Keyboard: Esc + focus trap ---------- */
  function focusables() {
    return Array.prototype.slice.call(
      dialog.querySelectorAll('a[href], button:not([disabled]), input:not([type="hidden"]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])')
    ).filter(function (el) { return el.offsetParent !== null; });
  }

  function onKeydown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== "Tab") return;

    var items = focusables();
    if (!items.length) return;
    var first = items[0];
    var last = items[items.length - 1];

    if (e.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  popup.querySelectorAll("[data-sk-popup-close]").forEach(function (el) {
    el.addEventListener("click", close);
  });

  /* ---------- Validation ---------- */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function validate() {
    var value = input.value.trim();
    var message = "";
    if (!value) message = "Please enter your business email.";
    else if (!EMAIL_RE.test(value)) message = "Enter a valid business email, e.g. name@company.com";

    showError(message);
    return !message;
  }

  function showError(message) {
    if (message) {
      errorEl.textContent = message;
      errorEl.hidden = false;
      form.classList.add("has-error");
      input.setAttribute("aria-invalid", "true");
    } else {
      errorEl.textContent = "";
      errorEl.hidden = true;
      form.classList.remove("has-error");
      input.removeAttribute("aria-invalid");
    }
  }

  input.addEventListener("input", function () {
    if (hasTriedSubmit) validate();
  });

  /* ---------- Submit ---------- */
  function setLoading(loading) {
    form.classList.toggle("is-loading", loading);
    form.querySelector('button[type="submit"]').disabled = loading;
    input.readOnly = loading;
    submitLabel.textContent = loading ? "Sending…" : "Send enquiry";
  }

  function send(payload) {
    if (!ENDPOINT) {
      // No backend configured yet: simulate a successful request.
      console.info("[SK popup] No data-endpoint set. Payload that would be sent:", payload);
      return new Promise(function (resolve) { setTimeout(resolve, 900); });
    }
    if (ACCESS_KEY) {
      // Web3Forms (same service as the main enquiry form)
      payload.access_key = ACCESS_KEY;
      payload.subject = "New website enquiry (pop-up): " + payload.email;
      payload.from_name = "SK Group website";
      payload.replyto = payload.email;
    }
    return fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload)
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        // Web3Forms replies { success: true/false }; treat anything else by HTTP status
        if (!res.ok || data.success === false) throw new Error(data.message || "Request failed: " + res.status);
        return data;
      });
    });
  }

  function showSuccess(email) {
    successEmail.textContent = email;
    formView.hidden = true;
    successView.hidden = false;
    successView.focus({ preventScroll: true });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    hasTriedSubmit = true;
    if (form.classList.contains("is-loading")) return;
    if (!validate()) {
      input.focus();
      return;
    }

    var email = input.value.trim();

    // Bot filled the hidden field: pretend it worked, send nothing.
    if (honeypot && honeypot.value) {
      showSuccess(email);
      return;
    }

    var payload = {
      email: email,
      source: form.querySelector('input[name="source"]').value,
      page: window.location.href,
      submittedAt: new Date().toISOString()
    };

    setLoading(true);
    send(payload)
      .then(function () {
        store(KEY_SUBMITTED, "1");
        remove(KEY_DISMISSED);
        showSuccess(email);
        // Hook for analytics (Google Analytics / Tag Manager)
        if (window.dataLayer) window.dataLayer.push({ event: "sk_enquiry_popup_submit" });
      })
      .catch(function () {
        showError("Something went wrong. Please try again, or email info@skgrouplimited.com.");
      })
      .then(function () { setLoading(false); });
  });

  /* ---------- Triggers: delay or scroll depth ---------- */
  function scrolledPercent() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (max <= 0) return 0;
    return (window.scrollY / max) * 100;
  }

  function onScroll() {
    if (scrolledPercent() >= SCROLL_PERCENT) open();
  }

  function removeTriggers() {
    clearTimeout(delayTimer);
    window.removeEventListener("scroll", onScroll);
  }

  function armTriggers() {
    if (!canAutoOpen()) return;
    delayTimer = setTimeout(open, DELAY_MS);
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* ---------- Public API & testing buttons ---------- */
  function reset() {
    remove(KEY_DISMISSED);
    remove(KEY_SUBMITTED);
    formView.hidden = false;
    successView.hidden = true;
    form.reset();
    hasTriedSubmit = false;
    showError("");
  }

  window.SKEnquiryPopup = {
    open: function () { open({ force: true }); },
    close: close,
    reset: reset,
    markSubmitted: function () { store(KEY_SUBMITTED, "1"); } // call from your other enquiry forms
  };

  document.querySelectorAll("[data-sk-popup-open]").forEach(function (btn) {
    btn.addEventListener("click", function () { open({ force: true }); });
  });
  document.querySelectorAll("[data-sk-popup-reset]").forEach(function (btn) {
    btn.addEventListener("click", function () { reset(); alert("Pop-up reset. Reload the page to see it again."); });
  });

  armTriggers();
})();
