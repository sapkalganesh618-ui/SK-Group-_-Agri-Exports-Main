/* =========================================================
   SK Group — admin, live mode (Supabase)
   Runs only when assets/js/config.js has database keys. Adds:
     · real sign-in (Supabase Auth) limited to emails in the "admins" table,
       password reset by email, sign-out, and a guard on every admin page
     · Products: list, add, edit, publish/unpublish, delete, photo upload
     · Categories counts, Media library (photo storage), Enquiries, Quotes,
       Activity log, Dashboard enquiry/quote figures, Settings
     · Dashboard, Traffic and Regions visitor figures from the page_views
       table (supabase/analytics.sql), recorded by assets/js/data.js
   ========================================================= */
(function () {
  const A = window.SKAdmin;
  const D = window.SKData;
  if (!A || !A.LIVE || !D) return;
  const { $, $$, esc, toast, setLoading } = A;

  const page = location.pathname.split("/").pop() || "index.html";
  const params = new URLSearchParams(location.search);
  const BUCKET = "product-photos";
  const CAT_PHOTO = { "grains-cereals": "grains", "pulses-lentils": "pulses", oilseeds: "oilseeds", spices: "spices", "fresh-produce": "produce", seeds: "seeds", "animal-feed": "feed", processed: "processed" };
  let sb = null;
  let CATS = [];

  const ready = D.client().then((c) => (sb = c));
  const slugify = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
  const fmtDate = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  function ago(iso) {
    const s = (Date.now() - new Date(iso).getTime()) / 1000;
    if (s < 60) return "Just now";
    if (s < 3600) return `${Math.round(s / 60)} min ago`;
    if (s < 86400) return `${Math.round(s / 3600)} h ago`;
    const d = Math.round(s / 86400);
    return d === 1 ? "Yesterday" : d < 7 ? `${d} days ago` : fmtDate(iso);
  }
  const since = (days) => new Date(Date.now() - days * 86400000).toISOString();
  const statCards = () => $$(".a-stat");
  function setStat(i, value, hint) {
    const card = statCards()[i];
    if (!card) return;
    if (value !== undefined) $(".a-stat__value", card).textContent = value;
    if (hint !== undefined) $(".a-stat__hint", card).textContent = hint;
  }
  function fail(err, title = "Something went wrong") {
    console.error(err);
    document.documentElement.classList.remove("auth-pending");
    toast(title, err && err.message ? err.message : String(err));
  }
  async function loadCategories() {
    if (CATS.length) return CATS;
    const { data, error } = await sb.from("categories").select("slug, name").order("sort");
    if (error) throw error;
    CATS = data;
    return CATS;
  }
  const catName = (slug) => (CATS.find((c) => c.slug === slug) || {}).name || slug;
  const catSlug = (name) => (CATS.find((c) => c.name === name) || {}).slug;
  const photoOf = (p) => D.photoUrl(p.photo_url) || `../assets/img/photos/${CAT_PHOTO[p.category_slug] || "hero"}.jpg`;

  /* ---------- Sign-in: password, then a code from an authenticator app ----------
     Step 1 checks the password. Step 2 asks for the 6-digit code from the admin's
     authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…).
     The first time, step 2 shows a QR code to set the app up. The database only
     opens admin data after step 2 (session level "aal2", see supabase/mfa.sql). */
  const LOGIN_ERRORS = {
    invalid_credentials: "Email or password is wrong.",
    email_not_confirmed: "Email or password is wrong.",
    weak_password: "Choose a stronger password, at least 8 characters.",
    same_password: "Choose a password you haven't used before.",
    over_request_rate_limit: "Too many attempts. Wait a few minutes and try again.",
    over_email_send_rate_limit: "Too many reset emails. Wait an hour and try again.",
    mfa_verification_failed: "That code is wrong or has expired. Enter the newest code from your app.",
    mfa_challenge_expired: "That code has expired. Enter the newest code from your app.",
    mfa_factor_not_found: "Two-step sign-in needs setting up again. Sign in once more.",
    mfa_verification_rejected: "That code was refused. Wait a moment and try again.",
  };
  // Anyone can open the sign-in page, so it never shows the server's own error text
  const loginMessage = (err) => LOGIN_ERRORS[err && err.code] || "Something went wrong. Check your connection and try again.";
  const COUNTS_AS_FAILED = ["invalid_credentials", "email_not_confirmed", "mfa_verification_failed", "mfa_challenge_expired"];

  /* Failed attempts: after 5 wrong passwords or codes, this browser waits 15 minutes.
     The hard limit is on the server (Supabase sign-in rate limit and the code step),
     which a script can't skip; this one stops a person guessing by hand. */
  const LOCK = { max: 5, minutes: 15, key: "sk-admin-login-fails" };
  function lockState() {
    try { return JSON.parse(localStorage.getItem(LOCK.key)) || { n: 0, until: 0 }; } catch (e) { return { n: 0, until: 0 }; }
  }
  const lockedMs = () => Math.max(0, lockState().until - Date.now());
  function noteFailure() {
    const s = lockState();
    s.n += 1;
    if (s.n >= LOCK.max) { s.n = 0; s.until = Date.now() + LOCK.minutes * 60000; }
    try { localStorage.setItem(LOCK.key, JSON.stringify(s)); } catch (e) {}
    return LOCK.max - s.n;
  }
  const clearFailures = () => { try { localStorage.removeItem(LOCK.key); } catch (e) {} };

  let mfa = null; // { factorId, enrolling, then }
  const inCodeStep = (form) => form.dataset.mode === "mfa";
  function loginError(msg) {
    const form = $("[data-login-form]");
    const el = form && inCodeStep(form) ? $("#login-code-error") : $("#login-password-error");
    if (el) el.textContent = msg;
  }
  function showLock(form) {
    const btn = $('[type="submit"]', form);
    const tick = () => {
      const ms = lockedMs();
      if (!ms) { btn.disabled = false; loginError(""); return; }
      btn.disabled = true;
      loginError(`Too many failed attempts. Try again in ${Math.ceil(ms / 60000)} min.`);
      setTimeout(tick, Math.min(ms, 30000));
    };
    tick();
  }
  function goNext() {
    const next = params.get("next");
    location.href = next && /^[a-z0-9-]+\.html(\?[^<>"]*)?$/.test(next) ? next : "index.html";
  }
  /** Is the signed-in email on the admin list? Works before the code step. */
  async function onAdminList() {
    let { data, error } = await sb.rpc("is_admin_email");
    if (error) ({ data, error } = await sb.rpc("is_admin")); // database from before mfa.sql
    return !error && data === true;
  }

  /** Step 2: ask for the code, or set up the app first if this admin has none yet. */
  async function startCodeStep(form) {
    const { data, error } = await sb.auth.mfa.listFactors();
    if (error) throw error;
    const verified = (data.totp || []).filter((f) => f.status === "verified");
    if (verified.length) {
      mfa = { factorId: verified[0].id };
    } else {
      // Remove a set-up that was started but never finished, then start a fresh one
      for (const f of (data.all || []).filter((x) => x.factor_type === "totp" && x.status !== "verified")) {
        await sb.auth.mfa.unenroll({ factorId: f.id });
      }
      const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
      const { data: en, error: e2 } = await sb.auth.mfa.enroll({ factorType: "totp", friendlyName: `SK admin ${stamp}` });
      if (e2) throw e2;
      mfa = { factorId: en.id, enrolling: true };
      $("[data-mfa-qr]", form).src = en.totp.qr_code;
      $("[data-mfa-secret]", form).textContent = en.totp.secret;
    }
    form.dataset.mode = "mfa";
    [form.email, form.password].forEach((f) => (f.closest(".a-field").hidden = true));
    $("[data-mfa]", form).hidden = false;
    $("[data-mfa-setup]", form).hidden = !mfa.enrolling;
    $(".admin-login__intro h1", form).textContent = mfa.enrolling ? "Set up two-step sign-in" : "Enter your sign-in code";
    $(".admin-login__intro p", form).textContent = mfa.enrolling
      ? "Admin accounts need a code from an authenticator app as well as the password. This is a one-time set-up."
      : "Open your authenticator app and enter the 6-digit code for SK Group admin.";
    $('[type="submit"]', form).textContent = mfa.enrolling ? "Turn on and sign in" : "Verify";
    form.code.value = "";
    form.code.focus();
  }

  A.hooks.login = async (form) => {
    const btn = $('[type="submit"]', form);
    if (lockedMs()) return showLock(form);
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = inCodeStep(form) ? "Checking…" : form.dataset.mode === "reset" ? "Saving…" : "Signing in…";
    const done = (msg) => { if (msg !== undefined) loginError(msg); btn.disabled = false; btn.textContent = label; };
    try {
      await ready;
      if (inCodeStep(form)) {
        const code = form.code.value.replace(/\s/g, "");
        if (!/^\d{6}$/.test(code)) { form.code.focus(); return done("Enter the 6-digit code from your app."); }
        const { error } = await sb.auth.mfa.challengeAndVerify({ factorId: mfa.factorId, code });
        if (error) throw error;
        clearFailures();
        if (mfa.then) return await mfa.then();
        return goNext();
      }
      if (form.dataset.mode === "reset") {
        const password = form.password.value;
        const { error } = await sb.auth.updateUser({ password });
        if (error && error.code === "insufficient_aal") {
          // Accounts with two-step sign-in confirm a code before the password changes
          await startCodeStep(form);
          mfa.then = async () => {
            const { error: e2 } = await sb.auth.updateUser({ password });
            if (e2) throw e2;
            location.href = "index.html";
          };
          return done();
        }
        if (error) throw error;
        location.href = "index.html";
        return;
      }
      const { error } = await sb.auth.signInWithPassword({ email: form.email.value.trim(), password: form.password.value });
      if (error) throw error;
      if (!(await onAdminList())) {
        await sb.auth.signOut();
        return done("This account can't use the admin.");
      }
      await startCodeStep(form);
      btn.disabled = false;
      btn.textContent = $('[type="submit"]', form).textContent;
    } catch (err) {
      if (err && COUNTS_AS_FAILED.includes(err.code)) {
        const left = noteFailure();
        if (lockedMs()) return done(), showLock(form);
        return done(`${loginMessage(err)} ${left} ${left === 1 ? "try" : "tries"} left before a ${LOCK.minutes}-minute wait.`);
      }
      done(loginMessage(err));
    }
  };

  A.hooks.logout = async () => {
    try { await ready; await sb.auth.signOut(); } finally { location.href = "login.html"; }
  };

  async function loginPage() {
    const form = $("[data-login-form]");
    if (!form) return;
    $(".admin-login__note")?.remove();
    if (params.get("denied")) loginError("That account is not on the admin list.");
    if (lockedMs()) showLock(form);
    $("[data-mfa-cancel]", form)?.addEventListener("click", async (e) => {
      e.preventDefault();
      await sb.auth.signOut();
      location.replace("login.html");
    });
    await ready;
    const { data: { session } } = await sb.auth.getSession();
    // Password reset: the emailed link signs the user in and lands here
    sb.auth.onAuthStateChange((event) => {
      if (event !== "PASSWORD_RECOVERY") return;
      form.dataset.mode = "reset";
      $(".admin-login__intro h1").textContent = "Choose a new password";
      $(".admin-login__intro p").textContent = "At least 8 characters. You will be signed in afterwards.";
      $('label[for="login-password"]').textContent = "New password *";
      form.password.setAttribute("autocomplete", "new-password");
      form.password.minLength = 8;
      $('[type="submit"]', form).textContent = "Save password";
    });
    // Already signed in: straight on, or to the code step if only the password was entered
    if (session && !location.hash.includes("type=recovery") && (await onAdminList())) {
      const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal && aal.currentLevel === "aal2") return location.replace("index.html");
      try { await startCodeStep(form); } catch (err) { loginError(loginMessage(err)); }
    }
    // "Forgot password?" sends a reset email instead of opening the mail app
    const forgot = $('a[href^="mailto:"]', form);
    forgot?.addEventListener("click", async (e) => {
      e.preventDefault();
      const email = form.email.value.trim();
      if (!email) { $("#login-email-error").textContent = "Enter your email first, then click Forgot password."; form.email.focus(); return; }
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      loginError(error ? loginMessage(error) : "If that email is an admin, a reset link is on its way.");
    });
  }

  /* ---------- Guard every other admin page ---------- */
  async function guard() {
    await ready;
    const { data: { session } } = await sb.auth.getSession();
    const back = `login.html?next=${encodeURIComponent(page + location.search)}`;
    if (!session) { location.replace(back); return false; }
    // Password only, no code yet: back to the code step
    const { data: aal } = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
    if (!aal || aal.currentLevel !== "aal2") { location.replace(back); return false; }
    const { data: ok, error } = await sb.rpc("is_admin");
    if (error || !ok) { await sb.auth.signOut(); location.replace("login.html?denied=1"); return false; }
    const email = session.user.email || "";
    $$(".admin-sidebar__who span").forEach((el) => (el.textContent = email));
    $$(".admin-avatar").forEach((el) => (el.textContent = email.slice(0, 2).toUpperCase()));
    document.documentElement.classList.remove("auth-pending");
    return true;
  }

  /* ---------- Products (A2/A4) ---------- */
  function productRow(p) {
    const status = p.status === "published" ? "Published" : "Draft";
    const name = catName(p.category_slug);
    const specs = (p.specs || []).map((s) => s.value).filter(Boolean).join(" · ") || "—";
    return `<tr data-id="${p.id}" data-name="${esc(p.name)}" data-cat="${esc(name)}" data-status="${status}" data-photo="${esc(p.photo_url || "")}" data-href="../products/${p.category_slug}.html">
      <td class="is-check"><input class="a-check" type="checkbox" aria-label="Select ${esc(p.name)}" data-select-row></td>
      <td data-col="0"><span class="a-product-cell"><img src="${esc(photoOf(p))}" alt="" width="40" height="40"><span>${esc(p.name)}${p.featured ? ' <span class="a-badge a-badge--draft" title="Shown on the home page">Home</span>' : ""}</span></span></td>
      <td data-col="1"><span>${esc(name)}</span></td>
      <td data-col="2"><span class="is-small">${esc(specs)}</span></td>
      <td data-col="3"><span class="a-badge a-badge--${status.toLowerCase()}" data-status>${status}</span></td>
      <td data-col="4"><span class="is-muted">${ago(p.updated_at)}</span></td>
      <td class="is-menu"><button class="a-row-action" type="button" aria-label="Actions for ${esc(p.name)}" data-row-menu>···</button></td>
    </tr>`;
  }

  function productStats() {
    const rows = $$("#products tbody tr");
    const pub = rows.filter((r) => r.dataset.status === "Published").length;
    setStat(0, rows.length, `Across ${CATS.length} categories`);
    setStat(1, CATS.length);
    setStat(2, pub);
    setStat(3, rows.length - pub);
    const count = $("[data-selected-count]");
    if (count) count.textContent = `0 of ${rows.length} row(s) selected.`;
  }

  async function productsPage() {
    const table = $("#products");
    if (!table) return;
    const regions = [$(".a-stats"), table.closest(".a-table-card")];
    regions.forEach((r) => setLoading(r, true));
    try {
      await loadCategories();
      const { data, error } = await sb.from("products").select("*").order("updated_at", { ascending: false });
      if (error) throw error;
      $("tbody", table).innerHTML = data.map(productRow).join("");
      table.dataset.actions = "edit,view,toggle,delete";
      productStats();
      const saved = params.get("saved");
      if (saved) {
        const live = params.get("status") === "published";
        const cat = params.get("cat");
        toast(live ? "Product published" : "Draft saved",
          live ? `${saved} is now live in ${catName(cat)}.` : `${saved} is saved as a draft and not shown on the site.`,
          live ? { href: `../products/${cat}.html`, label: "View" } : null);
        history.replaceState(null, "", location.pathname);
      }
      const q = params.get("q");
      if (q) { $("#filter-q").value = q; $("#admin-search").value = q; }
    } catch (err) { fail(err, "Could not load products"); }
    regions.forEach((r) => setLoading(r, false));
    A.applyFilters("products");
    A.initPhotoLoading(table);
  }

  const photoPath = (url) => { const m = String(url || "").match(new RegExp(`/${BUCKET}/(.+)$`)); return m ? decodeURIComponent(m[1]) : null; };

  async function salesTable(table) { return table.id === "enquiries" || table.id === "quotes" ? table.id : null; }

  A.hooks.rowAction = async (act, row, table) => {
    const name = row.dataset.name || "";
    try {
      if (table.id === "products") {
        if (act === "toggle") {
          const to = row.dataset.status === "Published" ? "draft" : "published";
          const { error } = await sb.from("products").update({ status: to }).eq("id", row.dataset.id);
          if (error) throw error;
          A.setStatus(row, cap(to));
          toast(to === "published" ? "Published" : "Hidden from the site", name);
        } else if (act === "delete") {
          if (!confirm(`Delete "${name}"?\n\nIt disappears from the website straight away. This cannot be undone.`)) return;
          const { error } = await sb.from("products").delete().eq("id", row.dataset.id);
          if (error) throw error;
          const path = photoPath(row.dataset.photo);
          if (path) await sb.storage.from(BUCKET).remove([path]);
          row.remove();
          toast("Product deleted", name);
        }
        productStats();
        return;
      }
      const kind = await salesTable(table);
      if (kind && (act === "Replied" || act === "Closed")) {
        const { error } = await sb.from(kind).update({ status: act.toLowerCase() }).eq("id", row.dataset.id);
        if (error) throw error;
        A.setStatus(row, act);
        toast(`Marked as ${act.toLowerCase()}`, name);
      }
    } catch (err) { fail(err, "Could not update"); }
  };

  /* ---------- Add / edit product (A3) ---------- */
  async function uniqueSlug(name) {
    const base = slugify(name) || "product";
    const { data } = await sb.from("products").select("slug").like("slug", `${base}%`);
    const taken = new Set((data || []).map((r) => r.slug));
    let s = base, i = 2;
    while (taken.has(s)) s = `${base}-${i++}`;
    return s;
  }

  A.hooks.saveProduct = async (product, { file, removed }) => {
    await ready;
    await loadCategories();
    const id = params.get("id");
    const row = {
      name: product.name,
      category_slug: catSlug(product.category) || CATS[0].slug,
      description: product.description,
      specs: product.specs,
      featured: product.featured,
      status: product.status === "Published" ? "published" : "draft",
    };
    if (file) {
      const ext = file.type === "image/png" ? "png" : "jpg";
      const path = `${slugify(product.name)}-${Date.now()}.${ext}`;
      const { error } = await sb.storage.from(BUCKET).upload(path, file, { contentType: file.type, cacheControl: "31536000" });
      if (error) throw error;
      row.photo_url = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    } else if (removed) {
      row.photo_url = null;
    }
    if (id) {
      const { error } = await sb.from("products").update(row).eq("id", id);
      if (error) throw error;
    } else {
      row.slug = await uniqueSlug(product.name);
      const { error } = await sb.from("products").insert(row);
      if (error) throw error;
    }
    location.href = `products.html?saved=${encodeURIComponent(product.name)}&status=${row.status}&cat=${row.category_slug}`;
  };

  async function productForm() {
    const form = $("[data-product-form]");
    if (!form) return;
    try {
      await loadCategories();
      // Category list comes from the database
      const sel = form.category;
      const current = sel.value;
      sel.innerHTML = '<option value="">Select a category</option>' + CATS.map((c) => `<option>${esc(c.name)}</option>`).join("");
      sel.value = current;
      const id = params.get("id");
      if (!id) return;
      const preview = $(".a-preview");
      setLoading(preview, true);
      const { data: p, error } = await sb.from("products").select("*").eq("id", id).single();
      setLoading(preview, false);
      if (error) throw error;
      $(".admin-title h1").textContent = "Edit product";
      $(".admin-title-row__desc").textContent = "Changes go live on the website as soon as you save.";
      document.title = `Edit ${p.name} · SK Group admin`;
      form.name.value = p.name;
      sel.value = catName(p.category_slug);
      form.description.value = p.description || "";
      const list = $("[data-spec-list]", form);
      const add = $("[data-spec-add]", form);
      $$("[data-spec-row]", list).forEach((r) => r.remove());
      (p.specs && p.specs.length ? p.specs : [{ label: "", value: "" }]).forEach((s) => {
        add.click();
        const r = $$("[data-spec-row]", list).pop();
        $('[name="spec_label"]', r).value = s.label || "";
        $('[name="spec_value"]', r).value = s.value || "";
      });
      $('[data-switch="published"]').setAttribute("aria-checked", String(p.status === "published"));
      $('[data-switch="featured"]').setAttribute("aria-checked", String(Boolean(p.featured)));
      if (p.photo_url) {
        form._setPhoto(D.photoUrl(p.photo_url));
        const box = $("[data-photo-file]", form);
        $("[data-photo-thumb]", box).src = D.photoUrl(p.photo_url);
        $("[data-photo-name]", box).textContent = "Current photo";
        box.hidden = false;
      }
      form.dispatchEvent(new Event("input"));
    } catch (err) { fail(err, "Could not load the product"); }
  }

  /* ---------- Categories (A9) ---------- */
  async function categoriesPage() {
    const table = $("#categories");
    if (!table) return;
    const card = table.closest(".a-table-card");
    setLoading(card, true);
    try {
      const { data, error } = await sb.from("products").select("category_slug, status, updated_at");
      if (error) throw error;
      $$("tbody tr", table).forEach((tr) => {
        const slug = (tr.dataset.href || "").split("/").pop().replace(".html", "");
        const mine = data.filter((p) => p.category_slug === slug);
        const pub = mine.filter((p) => p.status === "published").length;
        const cells = $$("td", tr);
        if (cells[1]) cells[1].innerHTML = `<span>${pub} product${pub === 1 ? "" : "s"}${mine.length > pub ? ` · ${mine.length - pub} draft` : ""}</span>`;
        const last = mine.map((p) => p.updated_at).sort().pop();
        if (cells[3] && last) cells[3].innerHTML = `<span>${fmtDate(last)}</span>`;
      });
    } catch (err) { fail(err, "Could not load categories"); }
    setLoading(card, false);
  }

  /* ---------- Enquiries (A11) and Quotes (A12) ---------- */
  async function salesPage(kind) {
    const table = $(`#${kind}`);
    if (!table) return;
    const regions = [$(".a-stats"), table.closest(".a-table-card")];
    regions.forEach((r) => setLoading(r, true));
    $(".admin-sample")?.remove();
    try {
      const { data, error } = await sb.from(kind).select("*").order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      const ths = $$("thead th", table);
      if (kind === "enquiries") { ths[2].textContent = "Name"; }
      else { ths[2].textContent = "Name"; }
      $("tbody", table).innerHTML = data.map((r) => {
        const status = cap(r.status);
        const subject = encodeURIComponent(`${kind === "quotes" ? "Your quote request" : "Your enquiry"}${r.product ? ": " + r.product : ""} · SK Group`);
        const second = kind === "quotes" ? `<span>${esc(r.port || "—")}</span>` : `<a class="a-link" href="mailto:${esc(r.email)}?subject=${subject}">${esc(r.email)}</a>`;
        return `<tr data-id="${r.id}" data-name="${esc(r.product || r.name)}" data-status="${status}" title="${esc(r.message || "")}">
          <td data-col="0"><strong style="font-weight:500">${esc(r.product || "General enquiry")}</strong><br><span class="is-small">${esc((r.message || "").slice(0, 90))}${(r.message || "").length > 90 ? "…" : ""}</span></td>
          <td class="is-mono" data-col="1">${second}</td>
          <td class="is-muted" data-col="2"><span>${esc(r.name)}${kind === "quotes" ? ` · <a class="a-link" href="mailto:${esc(r.email)}?subject=${subject}">${esc(r.email)}</a>` : ""}</span></td>
          <td class="is-muted" data-col="3"><span>${ago(r.created_at)}</span></td>
          <td data-col="4"><span class="a-badge a-badge--${r.status}" data-status>${status}</span></td>
          <td class="is-menu"><button class="a-row-action" type="button" aria-label="Actions for ${esc(r.product || r.name)}" data-row-menu>···</button></td>
        </tr>`;
      }).join("") || "";
      const fresh = data.filter((r) => r.status === (kind === "quotes" ? "new" : "open")).length;
      const month = data.filter((r) => r.created_at >= since(30));
      const replied = month.filter((r) => r.status === "replied").length;
      if (kind === "enquiries") {
        setStat(0, fresh, "Waiting for a reply");
        setStat(1, replied, "Last 30 days");
        setStat(2, month.length, "Received in the last 30 days");
        $(".a-stat__label", statCards()[2]).textContent = "Received";
        setStat(3, data.length, "All time");
        $(".a-stat__label", statCards()[3]).textContent = "Total";
      } else {
        setStat(0, fresh, "Not yet quoted");
        setStat(1, replied, "Last 30 days");
        const top = (key) => Object.entries(data.reduce((m, r) => (r[key] ? ((m[r[key]] = (m[r[key]] || 0) + 1), m) : m), {})).sort((a, b) => b[1] - a[1])[0];
        const tp = top("product"), tport = top("port");
        setStat(2, tp ? tp[0] : "—", tp ? `${tp[1]} request${tp[1] === 1 ? "" : "s"}` : "No requests yet");
        setStat(3, tport ? tport[0] : "—", tport ? `${tport[1]} request${tport[1] === 1 ? "" : "s"}` : "No requests yet");
      }
      // status filter options use the database's words
      const sel = $(`[data-filter-status="${kind}"]`);
      if (sel) sel.innerHTML = `<option value="">Status: All</option>` + (kind === "quotes" ? ["New", "Replied", "Closed"] : ["Open", "Replied", "Closed"]).map((s) => `<option>${s}</option>`).join("");
      if (!data.length) $("[data-empty]", table.parentElement).textContent = "Nothing yet. Submissions from the website forms appear here.";
    } catch (err) { fail(err, `Could not load ${kind}`); }
    regions.forEach((r) => setLoading(r, false));
    A.applyFilters(kind);
  }

  /* ---------- Activity (A8) + Dashboard (A5) ---------- */
  const EVENT_BADGE = { Enquiry: "New", "Quote request": "New", "Product added": "Published", "Product updated": "Published", "Draft saved": "Draft", "Product deleted": "Closed" };

  async function activityPage() {
    const table = $("#activity");
    if (!table) return;
    const regions = [$(".a-stats"), table.closest(".a-table-card")];
    regions.forEach((r) => setLoading(r, true));
    $(".admin-sample")?.remove();
    try {
      const { data, error } = await sb.from("activity").select("*").order("created_at", { ascending: false }).limit(300);
      if (error) throw error;
      $("tbody", table).innerHTML = data.map((a) => `<tr data-type="${esc(a.event)}">
        <td data-col="0"><strong style="font-weight:500">${esc(a.event)}</strong></td>
        <td class="is-small" data-col="1"><span>${esc(a.detail || "—")}</span></td>
        <td class="is-muted" data-col="2"><span>${esc(a.actor || "")}</span></td>
        <td class="is-muted" data-col="3"><span>${ago(a.created_at)}</span></td>
        <td data-col="4"><span class="a-badge a-badge--${(EVENT_BADGE[a.event] || "Draft").toLowerCase()}" data-status>${EVENT_BADGE[a.event] || "Info"}</span></td>
      </tr>`).join("");
      const today = data.filter((a) => a.created_at >= new Date(new Date().setHours(0, 0, 0, 0)).toISOString());
      setStat(0, today.length, "Forms and admin changes");
      setStat(1, today.filter((a) => /Enquiry|Quote/.test(a.event)).length, "Enquiries and quote requests today");
      setStat(2, today.filter((a) => /Product|Draft/.test(a.event)).length, "Product changes today");
      const v = await sb.rpc("admin_analytics", { days: 1 });
      setStat(3, v.error ? "—" : num(v.data.visitors), v.error ? "Run supabase/analytics.sql to count visitors" : "Website visitors in the last 24 hours");
      if (statCards()[3]) $(".a-stat__label", statCards()[3]).textContent = "Visitors (24 h)";
      const types = [...new Set(data.map((a) => a.event))];
      const sel = $('[data-filter-type="activity"]');
      if (sel) sel.innerHTML = '<option value="">All events</option>' + types.map((t) => `<option>${esc(t)}</option>`).join("");
    } catch (err) { fail(err, "Could not load activity"); }
    regions.forEach((r) => setLoading(r, false));
    A.applyFilters("activity");
  }

  async function dashboardPage(days = 30) {
    if (page !== "index.html") return;
    const stats = $(".a-stats");
    const recent = $('[aria-labelledby="recent-activity"]');
    [stats, recent].forEach((r) => setLoading(r, true));
    try {
      const from = since(days);
      const [enq, quo, act] = await Promise.all([
        sb.from("enquiries").select("id", { count: "exact", head: true }).gte("created_at", from),
        sb.from("quotes").select("id", { count: "exact", head: true }).gte("created_at", from),
        sb.from("activity").select("*").order("created_at", { ascending: false }).limit(5),
      ]);
      if (enq.error) throw enq.error;
      setStat(2, enq.count ?? 0, "From the contact form");
      setStat(3, quo.count ?? 0, "From the quote form");
      if (!act.error && recent) {
        $(".a-activity", recent).innerHTML = act.data.length
          ? act.data.map((a) => `<li><span class="a-activity__text"><span>${esc(a.event)}${a.detail ? ": " + esc(a.detail) : ""}</span><span class="a-activity__meta">${esc(a.actor || "")} · ${ago(a.created_at)}</span></span></li>`).join("")
          : '<li><span class="a-activity__text"><span>No activity yet</span><span class="a-activity__meta">Form submissions and product changes appear here</span></span></li>';
      }
    } catch (err) { fail(err, "Could not load the dashboard"); }
    [stats, recent].forEach((r) => setLoading(r, false));
  }

  /* ---------- Visitor figures: Dashboard (A5), Traffic, Regions ----------
     From the page_views table (supabase/analytics.sql) through admin_analytics(). */
  const REGION_OF = {};
  [["United Kingdom & Europe", "GB IE FR DE ES IT NL BE PT CH AT SE NO DK FI PL CZ HU RO BG GR TR UA RU RS HR LV LT EE LU SK SI MT CY IS"],
   ["Middle East & GCC", "AE SA QA BH KW OM IQ IR JO LB SY IL YE PS"],
   ["South Asia", "IN PK BD LK NP BT AF MV"],
   ["South-East & East Asia", "SG MY ID TH VN PH MM KH LA BN HK MO CN TW KR JP MN"],
   ["Africa", "EG MA DZ TN LY SD NG GH CI SN KE UG TZ ET SO DJ RW ZA MZ ZW ZM AO CD CM NA BW MU MG"],
   ["Americas", "US CA MX BR AR CL PE CO VE EC UY PY BO PA CR GT CU DO JM TT"],
   ["Oceania", "AU NZ FJ"]].forEach(([name, codes]) => codes.split(" ").forEach((c) => (REGION_OF[c] = name)));
  const regionOf = (c) => REGION_OF[c] || "Other regions";
  let names = null;
  const countryName = (c) => {
    if (!c) return "Unknown";
    try { names = names || new Intl.DisplayNames(["en"], { type: "region" }); return names.of(c); } catch (e) { return c; }
  };
  const num = (n) => Number(n || 0).toLocaleString("en-GB");
  const pct = (part, whole) => (whole ? Math.round((100 * part) / whole) : 0);
  const secs = (s) => { s = Math.round(s || 0); return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`; };
  function delta(cur, prev, days, unit = "%") {
    if (!prev) return cur ? `No data for the ${days} days before` : `No visits in the last ${days} days yet`;
    if (unit === "pts") { const d = cur - prev; return `${d > 0 ? "+" : d < 0 ? "−" : "±"}${Math.abs(d)} pts vs previous ${days} days`; }
    const d = ((cur - prev) / prev) * 100;
    return `${d >= 0 ? "+" : "−"}${Math.abs(d).toFixed(1)}% vs previous ${days} days`;
  }
  function source(host) {
    if (!host) return "Direct";
    if (/(^|\.)google\./.test(host)) return "Google search";
    if (/bing\.|yahoo\.|duckduckgo\.|yandex\.|baidu\.|ecosia\./.test(host)) return "Other search engines";
    if (/linkedin\.|lnkd\.in/.test(host)) return "LinkedIn";
    if (/whatsapp|wa\.me/.test(host)) return "WhatsApp";
    if (/facebook\.|fb\.|instagram\.|t\.co$|twitter\.|x\.com|youtube\./.test(host)) return "Social media";
    return "Other websites";
  }
  /** Fill an .a-bars list with [label, value, display] rows, widths relative to the largest. */
  function bars(list, rows, empty = "No visits yet") {
    if (!list) return;
    if (!rows.length) {
      list.innerHTML = `<li class="a-bar"><span class="a-bar__top"><span class="a-bar__label">${esc(empty)}</span><span class="a-bar__value">0</span></span><span class="a-bar__track"><span class="a-bar__fill" style="width:0%"></span></span></li>`;
      return;
    }
    const max = Math.max(...rows.map((r) => r[1]), 1);
    list.innerHTML = rows.map(([label, value, shown]) => `<li class="a-bar"><span class="a-bar__top"><span class="a-bar__label">${esc(label)}</span><span class="a-bar__value">${esc(shown ?? num(value))}</span></span><span class="a-bar__track"><span class="a-bar__fill" style="width:${Math.max(2, Math.round((100 * value) / max))}%"></span></span></li>`).join("");
  }
  const group = (rows, keyFn, valFn) => {
    const m = new Map();
    rows.forEach((r) => m.set(keyFn(r), (m.get(keyFn(r)) || 0) + valFn(r)));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  /** Top 4 plus "Other regions", as percentages. */
  function regionRows(countries, valFn, asPct = true) {
    const all = group(countries, (c) => regionOf(c.country), valFn);
    const total = all.reduce((s, r) => s + r[1], 0);
    let top = all.filter((r) => r[0] !== "Other regions").slice(0, 4);
    const rest = total - top.reduce((s, r) => s + r[1], 0);
    if (rest > 0) top.push(["Other regions", rest]);
    return top.map(([k, v]) => [k, v, asPct ? `${pct(v, total)}%` : num(v)]);
  }
  function chart(card, daily, days) {
    const svg = card && $("svg", card);
    if (!svg) return;
    const W = 680, H = 220, n = daily.length;
    const max = Math.max(...daily.map((d) => d.views), 4) * 1.1;
    const x = (i) => (n < 2 ? W / 2 : (i * W) / (n - 1)).toFixed(1);
    const y = (v) => (H - (v / max) * H).toFixed(1);
    const line = (key) => daily.map((d, i) => `${i ? "L" : "M"}${x(i)} ${y(d[key])}`).join(" ");
    const grid = [0, 55, 110, 165, 220].map((g) => `<line x1="0" x2="680" y1="${g}" y2="${g}" stroke="#f5f5f4" vector-effect="non-scaling-stroke"/>`).join("");
    svg.innerHTML = `${grid}
      <path d="${line("visitors")} L${W} ${H} L0 ${H} Z" fill="#ecfdf5"/>
      <path d="${line("views")}" fill="none" stroke="#78716c" stroke-width="1.5" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>
      <path d="${line("visitors")}" fill="none" stroke="#133e26" stroke-width="2" vector-effect="non-scaling-stroke"/>`;
    const tv = daily.reduce((s, d) => s + d.visitors, 0), tp = daily.reduce((s, d) => s + d.views, 0);
    svg.setAttribute("aria-label", `Visitors and page views per day over the last ${days} days: ${num(tv)} visitor-days and ${num(tp)} page views in total.`);
    const axis = $(".a-chart__axis", card);
    if (axis && n) {
      const picks = [0, 0.25, 0.5, 0.75, 1].map((f) => daily[Math.round(f * (n - 1))]);
      axis.innerHTML = picks.map((d) => `<span>${new Date(d.day + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>`).join("");
    }
    const sub = $(".a-card__sub", card);
    if (sub) sub.textContent = sub.textContent.replace(/last \d+ days/, `last ${days} days`);
  }
  const pageLabel = (p) => (p.path === "/" ? "Home" : p.title || p.path);

  async function analyticsPage(days = 30) {
    if (!["index.html", "traffic.html", "regions.html"].includes(page)) return;
    const cards = $$("[data-loadable]").filter((c) => !c.querySelector('#recent-activity'));
    cards.forEach((c) => setLoading(c, true));
    try {
      const { data: a, error } = await sb.rpc("admin_analytics", { days });
      if (error) {
        if (/admin_analytics|page_views|function/i.test(error.message || "")) {
          $(".admin-sample") && ($(".admin-sample").title = "Run supabase/analytics.sql in Supabase to see real visitor figures.");
          toast("Visitor figures not set up", "Run supabase/analytics.sql in the Supabase SQL Editor. Until then these figures are sample data.");
          return;
        }
        throw error;
      }
      $(".admin-sample")?.remove();
      $$(".admin-title-row__desc").forEach((p) => (p.textContent = p.textContent.replace(/last \d+ days/, `last ${days} days`)));
      const sum = (rows, k) => rows.reduce((s, r) => s + Number(r[k] || 0), 0);
      const chartCard = $(".a-chart");

      if (page === "index.html") {
        setStat(0, num(a.visitors), delta(a.visitors, a.prev_visitors, days));
        setStat(1, num(a.views), a.sessions ? `${(a.views / a.sessions).toFixed(1)} pages per visit` : "No visits yet");
        chart(chartCard, a.daily, days);
        bars($('[aria-labelledby="top-regions"] .a-bars'), regionRows(a.countries, (c) => c.visitors));
        bars($('[aria-labelledby="top-pages"] .a-bars'), a.pages.slice(0, 5).map((p) => [pageLabel(p), p.views]));
      }

      if (page === "traffic.html") {
        setStat(0, num(a.visitors), delta(a.visitors, a.prev_visitors, days));
        setStat(1, num(a.sessions), a.visitors ? `${(a.sessions / a.visitors).toFixed(1)} visits per visitor` : "No visits yet");
        setStat(2, secs(a.avg_secs), a.prev_sessions ? `${a.avg_secs >= a.prev_avg_secs ? "+" : "−"}${secs(Math.abs(a.avg_secs - a.prev_avg_secs))} vs previous ${days} days` : "Time between first and last page of a visit");
        setStat(3, `${a.bounce}%`, a.prev_sessions ? delta(a.bounce, a.prev_bounce, days, "pts") : "Visits that saw one page only");
        $(".a-stat__label", statCards()[1]).textContent = "Visits";
        $(".a-stat__label", statCards()[2]).textContent = "Avg. visit length";
        chart(chartCard, a.daily, days);
        const src = group(a.referrers, (r) => source(r.referrer), (r) => r.sessions);
        const srcTotal = sum(src.map(([, v]) => ({ v })), "v");
        bars($('[aria-labelledby="traffic-sources"] .a-bars'), src.map(([k, v]) => [k, v, `${pct(v, srcTotal)}%`]));
        const devTotal = sum(a.devices, "visitors");
        const DEV = { desktop: "Desktop", mobile: "Mobile", tablet: "Tablet" };
        bars($('[aria-labelledby="devices"] .a-bars'), a.devices.sort((p, q) => q.visitors - p.visitors).map((d) => [DEV[d.device] || d.device, d.visitors, `${pct(d.visitors, devTotal)}%`]));
        const table = $("#top-pages");
        if (table) {
          $("thead th[data-col='3']", table).textContent = "Share";
          $("tbody", table).innerHTML = a.pages.map((p) => `<tr><td data-col="0"><span>${esc(pageLabel(p))}</span></td><td class="is-mono" data-col="1"><span>${esc(p.path)}</span></td><td class="is-num" data-col="2"><span>${num(p.views)}</span></td><td class="is-num is-muted" data-col="3"><span>${pct(p.views, a.views)}%</span></td></tr>`).join("");
          $("[data-empty]", table.parentElement).textContent = "No visits yet. Page views appear here once people open the website.";
          A.refreshTable(table);
        }
      }

      if (page === "regions.html") {
        const enqBy = Object.fromEntries(a.enquiries.map((e) => [e.country || "", e.count]));
        const regs = regionRows(a.countries, (c) => c.visitors);
        const totalEnq = sum(a.enquiries, "count");
        const abroad = sum(a.enquiries.filter((e) => e.country && e.country !== "IN"), "count");
        const known = sum(a.enquiries.filter((e) => e.country), "count");
        setStat(0, num(a.countries.length), `Visited in the last ${days} days`);
        setStat(1, regs.length ? regs[0][0].replace("United Kingdom", "UK") : "—", regs.length ? `${regs[0][2]} of visitors` : "No visits yet");
        setStat(2, num(a.new_countries), `First visits in the last ${days} days`);
        setStat(3, known ? `${pct(abroad, known)}%` : "—", known ? "Enquiries and quotes from outside India" : totalEnq ? "Country not recorded for these" : "No enquiries yet");
        bars($('[aria-labelledby="visitors-by-region"] .a-bars'), regs);
        bars($('[aria-labelledby="enquiries-by-region"] .a-bars'),
          regionRows(a.enquiries.filter((e) => e.country), (e) => e.count, false), "No enquiries yet");
        const table = $("#top-countries");
        if (table) {
          const codes = new Set([...a.countries.map((c) => c.country), ...Object.keys(enqBy).filter(Boolean)]);
          const rows = [...codes].map((c) => ({ c, v: (a.countries.find((x) => x.country === c) || {}).visitors || 0, e: enqBy[c] || 0 })).sort((p, q) => q.v - p.v || q.e - p.e);
          $("tbody", table).innerHTML = rows.map((r) => `<tr><td data-col="0"><span>${esc(countryName(r.c))}</span></td><td class="is-muted" data-col="1"><span>${esc(regionOf(r.c))}</span></td><td class="is-num" data-col="2"><span>${num(r.v)}</span></td><td class="is-num" data-col="3"><span>${num(r.e)}</span></td></tr>`).join("");
          $("[data-empty]", table.parentElement).textContent = "No visits yet. Countries appear here once people open the website.";
          A.refreshTable(table);
        }
      }
    } catch (err) { fail(err, "Could not load visitor figures"); }
    finally { cards.forEach((c) => setLoading(c, false)); }
  }

  A.hooks.range = (days) => Promise.all([analyticsPage(days), dashboardPage(days)]);

  /* ---------- Media library (A10) ---------- */
  async function mediaPage() {
    const grid = $("[data-media-grid]");
    if (!grid) return;
    setLoading(grid, true);
    try {
      const { data, error } = await sb.storage.from(BUCKET).list("", { limit: 200, sortBy: { column: "created_at", order: "desc" } });
      if (error) throw error;
      grid.querySelectorAll("[data-uploaded]").forEach((li) => li.remove());
      grid.insertAdjacentHTML("afterbegin", data.filter((f) => f.id).map((f) => {
        const url = sb.storage.from(BUCKET).getPublicUrl(f.name).data.publicUrl;
        const kb = f.metadata && f.metadata.size ? `${Math.round(f.metadata.size / 1024)} KB` : "";
        return `<li data-uploaded><figure class="a-media"><img src="${esc(url)}" alt="" loading="lazy"><figcaption><strong>${esc(f.name)}</strong><span>Uploaded ${fmtDate(f.created_at)}${kb ? " · " + kb : ""}</span></figcaption></figure></li>`;
      }).join(""));
    } catch (err) { fail(err, "Could not load photos"); }
    setLoading(grid, false);
    A.initPhotoLoading(grid);
  }

  A.hooks.uploadMedia = async (files) => {
    if (!files.length) return;
    const big = files.filter((f) => f.size > 2 * 1024 * 1024);
    if (big.length) toast("Too large", `${big.map((f) => f.name).join(", ")} is over 2 MB and was skipped.`);
    const ok = files.filter((f) => f.size <= 2 * 1024 * 1024);
    try {
      for (const f of ok) {
        const ext = f.type === "image/png" ? "png" : "jpg";
        const { error } = await sb.storage.from(BUCKET).upload(`${slugify(f.name.replace(/\.[^.]+$/, ""))}-${Date.now()}.${ext}`, f, { contentType: f.type, cacheControl: "31536000" });
        if (error) throw error;
      }
      if (ok.length) toast(`${ok.length} photo${ok.length > 1 ? "s" : ""} uploaded`, "Use them when you add or edit a product.");
    } catch (err) { fail(err, "Upload failed"); }
    mediaPage();
  };

  /* ---------- Settings (A13) ---------- */
  A.hooks.settings = async (form) => {
    const card = $(".a-card", form);
    setLoading(card, true);
    try {
      const { data, error } = await sb.from("settings").select("key, value").in("key", ["company", "tracking"]);
      if (error) throw error;
      const all = Object.assign({}, ...data.map((r) => r.value));
      $$("[data-setting]", form).forEach((el) => {
        const key = el.name || el.dataset.switch;
        if (!(key in all)) return;
        if (el.getAttribute("role") === "switch") el.setAttribute("aria-checked", String(all[key]));
        else el.value = all[key];
      });
    } catch (err) { fail(err, "Could not load settings"); }
    setLoading(card, false);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const company = {}, tracking = {};
      $$("[data-setting]", form).forEach((el) => {
        const key = el.name || el.dataset.switch;
        if (el.getAttribute("role") === "switch") tracking[key] = el.getAttribute("aria-checked") === "true";
        else company[key] = el.value.trim();
      });
      const { error } = await sb.from("settings").upsert([{ key: "company", value: company }, { key: "tracking", value: tracking }]);
      if (error) return fail(error, "Could not save settings");
      toast("Settings saved", "Saved to the database.");
    });
  };

  /* ---------- Start ---------- */
  document.addEventListener("DOMContentLoaded", async () => {
    try {
      if (page === "login.html") return loginPage();
      if (!(await guard())) return;
      await Promise.all([productsPage(), productForm(), categoriesPage(), salesPage("enquiries"), salesPage("quotes"), activityPage(), dashboardPage(), analyticsPage(), mediaPage()]);
    } catch (err) { fail(err, "Could not connect to the database"); }
  });
})();
