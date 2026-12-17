# SK Group website

Static HTML, CSS and JS built from the Figma file **skgroup**, page *Website v2 (Redesign)*,
with GSAP + Lenis motion and a Supabase backend for products, forms and the admin.

**Going live?** Follow [docs/LAUNCH.md](docs/LAUNCH.md): database, admin login, Google Analytics,
hosting and domain, step by step.

## Structure

```
index.html                 01 Home
products.html              02 Products
products/*.html            03–10 Category pages (8)
export-process.html        11 Export process
quality.html               12 Quality & certifications
packing-logistics.html     13 Packing & logistics
export-markets.html        14 Export markets
about.html                 15 About
faq.html                   16 FAQ
contact.html               17 Contact
quote.html                 18 Request a quote   (?product=… pre-fills the product)
thank-you.html             19 Thank you         (noindex)
terms.html / privacy.html  20–21 Legal
404.html                   Any address that doesn't exist (built from tools/pages.js; links start at /)
500.html                   Server problems (edited by hand, self-contained)
_config.yml                Files GitHub Pages must not publish (docs, SQL, tools…)

admin/                     A1–A13 Admin (noindex; preview mode until config.js has keys)
  login.html               A1 Sign in
  index.html               A5 Dashboard
  traffic.html · regions.html · activity.html      A6–A8 Insights
  products.html            A2 Products (A4 "saved" toast via ?saved=)
  product-new.html         A3 Add product
  categories.html · media.html                    A9–A10 Catalogue
  enquiries.html · quotes.html                    A11–A12 Sales
  settings.html            A13 Settings

assets/
  css/
    tokens.css       Figma variables: colour, type, spacing, radius, effects
    base.css         Reset, page shell, type helpers (Figma text styles)
    components.css   One block per Figma component, incl. hover states and the Products dropdown
    layout.css       Sections shared by several pages (hero variants, close, grids)
    pages/*.css      Page-only layout (home, products, services, about, faq, forms, legal)
    admin.css        Admin shell and Admin/* components (loads after tokens + base only)
  css/motion.css     Intro, page curtain, scroll progress, split text, cookie banner
  js/config.js       ← THE settings file: Supabase URL + anon key, GA Measurement ID
  js/data.js         Data layer (Supabase), shared by site and admin
  js/analytics.js    GA4 after cookie consent + lead events (SKTrack)
  js/motion-boot.js  Runs first in <head>: motion classes, reduced-motion check, failsafe
  js/motion.js       GSAP + ScrollTrigger + SplitText + DrawSVG + Lenis (public pages only)
  js/main.js         Home content data, nav + dropdown, FAQ, forms, live catalogue
  js/admin.js        Admin tables, filters, CSV export, switches, product form, toast (both modes)
  js/admin-boot.js   Hides admin pages until the sign-in check is done (live mode)
  js/admin-live.js   Admin live mode: sign-in, products CRUD + photo upload, enquiries, quotes…
  img/brand/         Logos (SVG, exported from Figma)
  img/photos/        Photos (JPEG, exported from Figma)

tools/
  partials.js        Top bar, nav with Products dropdown, close section, footer
  pages.js           Content of pages 11–21 (copy and SEO from the Figma frames)
  admin.js           Admin sidebar, topbar and all admin pages
  catalog.js         Reads the products from products/*.html → supabase/seed.sql
  build.js           Builds pages 11–21, /admin, seed.sql, sitemap.xml and robots.txt, and re-syncs
                     header/footer/scripts into every other page

supabase/schema.sql   Tables, security rules (RLS), activity triggers, photo bucket. Run first.
supabase/seed.sql     Categories + the 44 products on the site today. Run second.
supabase/limits.sql   Form rate limits and daily email cap. Run after schema.sql and analytics.sql.
supabase/functions/submit-form   Receives every form: limits, saving, email.
supabase/tests/       Access tests: one user tries to open, change and delete another's records.
                      Run after any change to the SQL: cd supabase/tests && npm install && npm test
docs/LAUNCH.md        Launch guide
sitemap.xml · robots.txt   Generated; admin and thank-you excluded
```

Stylesheets load in this order: `tokens → base → components → layout → pages/<page>`.

## Editing

- **Header, nav, dropdown or footer:** edit `tools/partials.js`, then run `node tools/build.js`.
  Every page is updated.
- **Pages 11–21:** edit `tools/pages.js`, then run `node tools/build.js`.
- **Home, Products and category pages:** edit the HTML directly. The build only rewrites their
  header (from `<!-- Web/Top Bar` to `<main`) and footer (from `<!-- Web/Footer` to the end).

## Admin

The admin has two modes, chosen by `assets/js/config.js`:

- **Preview mode** (no database keys, as shipped): the Figma screens with sample data. Sign-in is
  not checked and saved products/settings stay in this browser (localStorage). Don't put the
  admin on a public URL in this mode.
- **Live mode** (keys set): real sign-in for emails in the `admins` table, and every page reads
  from and writes to the database. Adding, editing, publishing or deleting a product changes the
  public site immediately. Enquiries and quotes are the real form submissions. See
  [docs/LAUNCH.md](docs/LAUNCH.md) for what each page does.
- Visitor figures (Dashboard, Traffic, Regions) stay sample data in both modes; they need the
  GA4 Data API (LAUNCH.md 4.4).
- Edit the admin in `tools/admin.js` and `assets/css/admin.css`, then run `node tools/build.js`.
  Live behaviour is in `assets/js/admin-live.js`. The admin loads no animation libraries.

## Motion

Public pages only, with GSAP 3.13 (ScrollTrigger, SplitText, DrawSVG) and Lenis from jsDelivr:

- **Home intro:** the SK logo draws itself, the leaf grows and the wordmark rises, then the screen
  lifts away. Once per visit; any click or key skips it.
- **Page transitions:** a green curtain with the logo between internal pages (skips new tabs,
  mail/phone/WhatsApp links and links marked `data-no-transition`).
- **Scroll:** Lenis smooth scrolling, a progress bar, hero parallax and fade, headings revealed
  line by line, sections revealed in batches, photos unmasked and slowly zoomed, number count-ups.
- **Hover (mouse only):** magnetic primary buttons, tilting category tiles, lifting cards and rows.
- **Reduced motion:** with the system setting on, none of this runs and everything shows as the
  plain page. If a CDN fails, a 3-second failsafe shows everything too.

AOS, anime.js and Motion One were left out on purpose: GSAP already covers what each does, and
loading several animation libraries makes pages heavier and the libraries fight over the same
elements. Tune timings in `assets/js/motion.js`.

## Loading states

Built from the "· Loading" frames in Figma and the Web/Skeleton atom. Figma's rule: a skeleton shows
only while that content is genuinely loading, has the same size as the real content, and never
appears on text that ships with the page.

- **Photos (site and admin):** each photo pulses as a Block skeleton until it has loaded
  (`.sk-photo`, set by `main.js` / `admin.js`). Already-cached photos never show it.
- **Admin data:** every data region carries `data-loadable`. Call `SKAdmin.setLoading(region, true)`
  while its data is being fetched and `false` when it arrives; stats, charts, tables and media
  then show their loading look without moving anything. Uploading a product photo uses this now.
- **Review:** add `?state=loading` to any admin URL to see every region in its loading state, to
  compare with Figma. Visitors never see this.
- Skeleton styles: `base.css` (atom) and `admin.css` (admin regions); colours in `tokens.css`.

## Forms

The Contact and Quote forms post to the Supabase Edge Function in `supabase/functions/submit-form`
(address: `FORM_ENDPOINT` in `tools/pages.js`), then go to `thank-you.html`. The function checks that
the email's domain exists, applies the limits in `supabase/limits.sql` (per IP, per person, daily
cap), saves to the `enquiries` / `quotes` tables and sends one email. The browser can't write to
those tables directly. Setup and limits: [docs/LAUNCH.md](docs/LAUNCH.md), step 3b.

## Preview locally

```
python -m http.server 5520
```

Then open http://localhost:5520. Open the files through a local server like this, not by
double-clicking them: browsers block parts of the site (the database, some scripts) on `file://`.
