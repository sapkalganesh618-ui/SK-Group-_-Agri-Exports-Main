# Launch guide — SK Group website

Everything you need to take the site live: the database and admin, Google Analytics, hosting
and the domain. Work through it top to bottom. It takes about an hour, and every service used
has a free plan that is enough for this site.

The site works before any of this is done. Without database keys, pages show the products
written in their HTML and the admin runs in **preview mode** (sample data, no real sign-in).
Once the keys are in place, everything switches to **live mode** by itself.

---

## How the pieces connect

```
                ┌──────────────────────────── Supabase (backend) ───────────────────────────┐
                │  Postgres database          Auth (admin sign-in)      Storage (photos)     │
                │  products · categories      admins allowlist          bucket:              │
                │  enquiries · quotes         password reset email      product-photos       │
                │  settings · activity                                                       │
                │  Row-level security: the public can only READ published products and      │
                │  WRITE new enquiries/quotes. Everything else needs a signed-in admin.      │
                └────────────▲───────────────────────────────▲──────────────────────────────┘
                             │ anon key (read published,      │ signed-in admin session
                             │ submit forms)                  │ (read + write everything)
         ┌───────────────────┴─────────┐          ┌───────────┴───────────────────┐
         │  Public site (/)            │          │  Admin (/admin)               │
         │  data.js → main.js          │          │  data.js → admin.js           │
         │  · category product grids   │          │          → admin-live.js      │
         │  · product counts (nav,     │          │  · add / edit / publish /     │
         │    home tiles, products)    │          │    delete products + photos   │
         │  · home "Export ready" list │          │  · enquiries, quotes, status  │
         │  · contact + quote forms    │          │  · activity, media, settings  │
         └──────────────┬──────────────┘          └───────────────────────────────┘
                        │ only after the visitor accepts cookies
                        ▼
                 Google Analytics 4  (analytics.js: page views + lead events)
```

- **One settings file connects everything:** `assets/js/config.js`. Both the public site and the
  admin read it, so there is nothing else to wire up.
- **An admin change is live straight away.** Publish a product in the admin and it appears on its
  category page, in the counts and (if "Feature on home page" is on) on the Home page the next
  time a visitor loads the page. There's no rebuild or redeploy.
- **Unpublished means hidden.** A product set to draft is visible only in the admin.
- **If the database can't be reached,** the public pages keep the products written in their HTML,
  so the site never shows an empty page.

---

## 1. Create the database (Supabase)

1. Go to **supabase.com**, sign up, then **New project**. Pick a region close to your buyers
   (e.g. *West EU (London)*) and save the database password somewhere safe.
2. Open **SQL Editor → New query**, paste the whole of `supabase/schema.sql` and click **Run**.
   This creates the tables, the security rules and the `product-photos` storage bucket.
3. New query again: paste `supabase/seed.sql` and **Run**. This loads the 8 categories and the
   44 products that are on the site today, plus your company details.
   (Re-generate it any time with `node tools/build.js`. It's safe to run twice.)

## 2. Create your admin login

1. **Authentication → Users → Add user → Create new user.** Enter the email and a strong
   password, and tick *Auto confirm user*.
2. **SQL Editor**, run (with your email):
   ```sql
   insert into public.admins (email) values ('you@yourcompany.com');
   ```
   Only emails in this table can use the admin, even if someone else creates an account.
   Add a teammate the same way: Add user, then insert their email.
3. **Authentication → Sign In / Providers:** turn **off** "Allow new users to sign up".
   Admins are only ever added by you, as above.
4. **Authentication → URL Configuration:** set *Site URL* to `https://skgrouplimited.com`, and
   add `https://skgrouplimited.com/admin/login.html` to *Redirect URLs*. That's where the
   "Forgot password?" email sends you back to choose a new password. Add
   `http://localhost:5520/admin/login.html` too if you test locally.

## 3. Connect the site to the database

1. **Project Settings → API** (or **Connect**). Copy the *Project URL* and the *anon / public* key.
2. Paste both into `assets/js/config.js`:
   ```js
   window.SK_CONFIG = {
     supabaseUrl: "https://abcdefgh.supabase.co",
     supabaseAnonKey: "eyJhbGciOi…",
     gaMeasurementId: "",            // step 4
     siteUrl: "https://skgrouplimited.com",
   };
   ```
   The anon key is **meant to be public**: the security rules from `schema.sql` decide what it
   can do. **Never** put the *service_role* key in any file of this site.
3. Open `/admin/login.html` and sign in. You should see your email in the sidebar and the
   44 products in **Products**.

**Test it:** in the admin, add a product to *Spices* with a photo and *Published* on, then open
`/products/spices.html`. It's there. Switch it to draft from the row menu (···) and refresh:
it's gone. Send the contact form on the site and it appears under **Enquiries**.

### What the admin does in live mode

| Page | What it does |
|---|---|
| Sign in | Real sign-in, limited to the admins list. "Forgot password?" emails a reset link. |
| Products | All products, drafts included. Row menu: Edit, View on site, Publish/Unpublish, Delete. Filters, search and CSV export. |
| Add / Edit product | Name, category, description, specs, photo (uploaded to storage, max 2 MB), Published, Feature on home page. |
| Categories | Live product counts per category. |
| Media library | Photos in storage; upload more. |
| Enquiries / Quotes | Form submissions from the site. Email links reply with the subject filled in; mark Replied or Closed. |
| Activity | Log of form submissions and product changes (written by the database itself). |
| Dashboard | Enquiry and quote counts and recent activity from the database. Visitor figures stay sample data (see 4.4). |
| Settings | Company details and tracking switches, saved in the database. |

---

## 4. Google Analytics 4

### 4.1 Create the property
1. **analytics.google.com → Admin → Create → Property.** Name it *SK Group website*, set your
   time zone and currency.
2. **Data streams → Add stream → Web.** URL `https://skgrouplimited.com`. Copy the
   **Measurement ID** (looks like `G-AB12CD34EF`).

### 4.2 Where to put it
Put it in **one place only**: `assets/js/config.js` → `gaMeasurementId: "G-AB12CD34EF"`.
Don't paste Google's `<script>` snippet into the pages; `assets/js/analytics.js` already
does it, on every public page and never on the admin.

### 4.3 What is tracked
- **Nothing until the visitor accepts.** A cookie banner appears on the first visit (UK/EU
  rules). Analytics loads only after *Accept*, and the choice is remembered. The **Cookie
  settings** link in the footer reopens the banner. The banner and link only appear once a
  Measurement ID is set.
- **Page views,** automatically.
- **Leads,** as events you can mark as *Key events* in GA (Admin → Events):

  | Event | When |
  |---|---|
  | `generate_lead` | Contact or quote form sent (with `form` and `product`) |
  | `quote_click` | Any "Request a quote" button |
  | `whatsapp_click` | WhatsApp link |
  | `contact_click` | Email or phone link |

  To track something else from your own code: `SKTrack("event_name", { key: "value" })`.

### 4.4 Visitor figures in the admin
The admin's Dashboard, Traffic and Regions charts are sample data. Google Analytics doesn't let
a web page read its numbers directly; it needs a server-side key. Two options:
- **Simple:** use GA's own reports, or make a free **Looker Studio** report from the GA property
  and bookmark it next to the admin.
- **Built in:** a small Supabase Edge Function that calls the *GA4 Data API* with a Google
  service account and returns the figures to the admin charts. This is a good next phase.

### 4.5 Google Search Console (recommended)
**search.google.com/search-console → Add property → Domain**, verify with the DNS record it
gives you, then **Sitemaps → submit** `https://skgrouplimited.com/sitemap.xml`. The sitemap
and `robots.txt` are generated by `node tools/build.js`, and the admin is excluded from search.
Link Search Console to GA4 under GA *Admin → Product links*.

---

## 5. Hosting and the domain

The site is plain files, so any static host works. Netlify, Cloudflare Pages and Vercel are all
free for this size and serve `/products` for `products.html`, matching the canonical URLs.

**Netlify (easiest):** app.netlify.com → *Add new site → Deploy manually* → drag this folder in.
Then *Domain management → Add domain* `skgrouplimited.com` and set the DNS records it shows at
your domain registrar. HTTPS is switched on automatically.

**Cloudflare Pages:** dash.cloudflare.com → *Workers & Pages → Create → Pages → Upload assets*.
Good if your domain's DNS is already at Cloudflare.

For automatic deploys, put the folder in a GitHub repository and connect it to the host
instead of uploading. Every push then publishes. No build command is needed (the output
directory is the folder itself).

After the domain works, update **Supabase → Authentication → URL Configuration** (step 2.4) and
the GA data stream URL if they differ.

---

## 6. Before you announce it

- [ ] `config.js` has the Supabase URL + anon key and the GA Measurement ID
- [ ] Signed in to `/admin`, changed a product, saw it on the site
- [ ] Sent a test enquiry and a test quote, and saw both in the admin
- [ ] Public sign-ups are off in Supabase (step 2.3)
- [ ] Cookie banner appears; GA *Realtime* shows you after accepting
- [ ] Sitemap submitted in Search Console
- [ ] Opened the site on a phone: menu, forms, animations
- [ ] Turned on *Reduce motion* (Windows: Settings → Accessibility → Visual effects →
      Animation effects off). The site shows everything with no animation.

## Good to know

- **Spam:** forms have a hidden honeypot field. If spam gets through, add **Cloudflare
  Turnstile** (free, no puzzles) and check it in a Supabase Edge Function before inserting.
- **New-enquiry emails:** Supabase doesn't email you about new rows by itself. Add a
  *Database Webhook* (Database → Webhooks) on `enquiries` and `quotes` to a service like
  Zapier/Make, or an Edge Function with Resend, to get an email per submission.
- **Backups:** the free plan keeps daily backups for 7 days. Export products any time from
  the admin with *Export CSV*.
- **Company details in Settings** are saved in the database. The public pages still show the
  phone numbers and addresses written in their HTML (`tools/partials.js`), so change both.
- **Free-plan pause:** a free Supabase project pauses after a week with no visits at all.
  A live site with visitors won't pause; the Pro plan never does.

---

## Hosting on GitHub Pages (alternative to step 5)

1. github.com → **New repository** → name `sk-group-website` → Public → **Create**.
2. **uploading an existing file** → drag in *everything inside* the unzipped folder
   (including `.gitignore` and `.nojekyll`; turn on "show hidden files" in Explorer) → **Commit changes**.
3. Repository **Settings → Pages** → Source: **Deploy from a branch** → Branch `main`, folder `/ (root)` → **Save**.
   After about a minute the site is at `https://<your-username>.github.io/sk-group-website/`.
4. Custom domain: same page → *Custom domain* `skgrouplimited.com` → Save, then at your domain
   registrar add the DNS records GitHub shows (four `A` records + `www` CNAME) and tick **Enforce HTTPS**.
5. Update Supabase *Authentication → URL Configuration* with the new address (step 2.4).

`config.js` with the Supabase URL and **anon** key is safe to commit: it is public by design.
Never commit the *service_role* key or the database password.
To update the site later, upload the changed files again (or use GitHub Desktop) — Pages republishes automatically.
