/* =========================================================
   SK Group — page content for the root pages built by tools/build.js
   Copy, titles and meta descriptions come from the Figma frames 11–21
   and their SEO spec frames (page "Website v2 (Redesign)").
   ========================================================= */

const { SITE, CATEGORIES, close } = require("./partials");

const pad = (i) => String(i + 1).padStart(2, "0");
const geo = `      <span class="geo geo--ring geo-tr" aria-hidden="true"></span>
      <span class="geo geo--dot geo-tr" aria-hidden="true"></span>
`;
const heading = (eyebrow, title, id, extra = "") => `        <div class="section-heading reveal">
          <p class="t-label eyebrow">${eyebrow}</p>
          <h2 class="t-display-xl" id="${id}">${title}</h2>${extra}
        </div>`;

// Web/Section/Hero · Products (dark photo) — used by the Services pages
const darkHero = ({ mod, eyebrow, title, lead, actions = true }) => `    <!-- Web/Section/Hero -->
    <section class="hero hero--short ${mod}" aria-labelledby="hero-title">
      <div class="container hero__content">
        <p class="t-label hero__eyebrow">${eyebrow}</p>
        <h1 class="t-display-2xl hero__title" id="hero-title">${title}</h1>
        <p class="t-lead hero__lead">${lead}</p>${actions ? `
        <div class="hero__actions">
          <a class="btn btn--primary" href="quote.html">Request a quote</a>
          <a class="btn btn--secondary" href="contact.html">Ask for an unlisted product <span class="btn__arrow" aria-hidden="true">→</span></a>
        </div>` : ""}
      </div>
    </section>
`;

// Web/Section/Hero · About, Theme=Light
const lightHero = ({ eyebrow, title, lead, legal = false }) => `    <!-- Web/Section/Hero · ${legal ? "Legal" : "About"} (light) -->
    <section class="hero hero--light${legal ? " hero--legal" : ""}" aria-labelledby="hero-title">
      <div class="container hero__content">
        <p class="t-label hero__eyebrow">${eyebrow}</p>
        <h1 class="t-display-2xl hero__title" id="hero-title">${title}</h1>${lead ? `
        <p class="t-lead hero__lead">${lead}</p>` : ""}
      </div>
    </section>
`;

const listCol = (title, items) => `          <div class="list-col">
            <h3 class="t-display-sm">${title}</h3>
            <ul>
${items.map((t) => `              <li class="list-item">${t}</li>`).join("\n")}
            </ul>
          </div>`;

const DOCS = [
  "Commercial invoice", "Packing list", "Clean on-board bill of lading",
  "Certificate of origin", "Phytosanitary certificate", "Third-party inspection certificate (on request)",
];
const documentsSection = (alt) => `    <!-- Web/Section/Documents -->
    <section class="section${alt ? " section--alt" : ""}" aria-labelledby="docs-title">
      <div class="container section__stack">
${heading("Paperwork", "Documents with every shipment.", "docs-title")}
        <ol class="doc-grid reveal">
${DOCS.map((d, i) => `          <li class="doc-row"><span class="doc-row__num">${pad(i)}</span>${d}</li>`).join("\n")}
        </ol>
      </div>
    </section>
`;

const webPage = (name, url) => ({ "@context": "https://schema.org", "@type": "WebPage", name, url: `${SITE}/${url}` });

/* ---------------------------------------------------------------- 11 */
const STEPS = [
  ["Enquiry", "Tell us the product, grade, packing and destination port, by form, email or WhatsApp.", "You send: product · spec · port"],
  ["Quote &amp; sample", "We reply within 24 hours with specs and availability, and courier a pre-shipment sample on request.", "You get: spec sheet · sample"],
  ["Sourcing &amp; QC", "We buy grower-direct and inspect each batch for moisture and purity before it is accepted for your order.", "We check: moisture · purity · grading"],
  ["Packing &amp; documents", "Lots are packed to your brief and we prepare the full export document set.", "You get: invoice · packing list · certificates"],
  ["Shipping", "FCL or LCL is booked from Mundra, JNPT or Chennai; the bill of lading is released against the agreed payment terms.", "You get: clean on-board B/L · tracking"],
];

const exportProcess = {
  file: "export-process.html", url: "export-process", css: "services", nav: "dark", current: "export-process", preload: "process",
  title: "How to Import Agro Products from India in 5 Steps",
  desc: "Enquiry, quote and sample, sourcing and QC, packing and documents, shipping: how an SK Group export order runs, with Incoterms and payment terms.",
  ld: webPage("How an export order works, from enquiry to your port.", "export-process"),
  body: darkHero({ mod: "hero--process", eyebrow: "Services · Export process", title: "How an export order works, from enquiry to your port.", lead: "A short, documented process, so you always know what happens next and what you will receive." }) + `
    <!-- Web/Section/Steps -->
    <section class="section" aria-labelledby="steps-title">
${geo}      <div class="container section__stack">
${heading("Five steps", "What happens after you send an enquiry.", "steps-title")}
        <ol class="process-steps">
${STEPS.map(([t, d, o], i) => `          <li class="reveal">
            <div class="process-step">
              <span class="process-step__num">${pad(i)}</span>
              <div class="process-step__text">
                <h3 class="t-display-md">${t}</h3>
                <p class="process-step__desc">${d}</p>
              </div>
              <p class="t-label process-step__out">${o}</p>
            </div>
          </li>`).join("\n")}
        </ol>
      </div>
    </section>

    <!-- Web/Section/Terms -->
    <section class="section section--alt" aria-labelledby="terms-title">
      <div class="container section__stack">
${heading("Commercial terms", "Incoterms, payment and paperwork.", "terms-title")}
        <div class="cols cols--3 terms-cols reveal">
${listCol("Incoterms", ["FOB Mundra, JNPT or Chennai", "CIF to your nearest seaport"])}
${listCol("Payment", ["Irrevocable confirmed LC at sight", "Or advance T/T deposit", "Balance against copy of the bill of lading"])}
${listCol("Documents", ["Commercial invoice", "Packing list", "Clean on-board bill of lading", "Certificate of origin", "Phytosanitary certificate"])}
        </div>
      </div>
    </section>

` + close(),
};

/* ---------------------------------------------------------------- 12 */
const CHECKPOINTS = [
  ["Field QC", "We buy grower-direct and check crop condition, variety and harvest timing at origin."],
  ["Sample approval", "Pre-shipment samples go by DHL or FedEx for your lab and grading approval before you contract."],
  ["Dock QC", "Each batch is checked for moisture and purity before it is loaded into the container."],
];
const PARAMS = [
  ["Moisture", "Batch moisture tested against the contract spec", "Every batch"],
  ["Purity", "Foreign matter and admixture limits", "Every batch"],
  ["Grading", "Size or count grading to buyer spec", "Per contract"],
  ["Germination", "Onion and vegetable seed lots", "Seed lots"],
  ["Aflatoxin", "Oil cakes and meals", "Per lot"],
  ["Third-party", "SGS or independent inspection", "On request"],
];
const REGS = [
  ["IEC", "Importer Exporter Code, DGFT"],
  ["APEDA RCMC", "Registration-cum-membership for agri exports"],
  ["Phytosanitary", "Per shipment, plant quarantine authority"],
  ["GST &amp; company registration", "Tax and company registration"],
];

const quality = {
  file: "quality.html", url: "quality", css: "services", nav: "dark", current: "quality", preload: "quality",
  title: "Quality Control &amp; Export Certifications: SK Group",
  desc: "Field and dock QC, moisture and purity checks on every batch, sample approval before contract, and the export documents sent with each shipment.",
  ld: webPage("Quality checks on every lot, from field to container.", "quality"),
  body: darkHero({ mod: "hero--quality", eyebrow: "Services · Quality", title: "Quality checks on every lot, from field to container.", lead: "Field and dock QC, moisture and purity on every batch, and samples you approve before you sign." }) + `
    <!-- Web/Section/Checkpoints -->
    <section class="section" aria-labelledby="cp-title">
${geo}      <div class="container section__stack">
${heading("Three checkpoints", "Every order passes the same three checks.", "cp-title")}
        <ol class="cols cols--3">
${CHECKPOINTS.map(([t, d], i) => `          <li class="checkpoint reveal">
            <span class="checkpoint__num">${pad(i)}</span>
            <h3 class="t-display-md">${t}</h3>
            <p class="checkpoint__desc">${d}</p>
          </li>`).join("\n")}
        </ol>
      </div>
    </section>

    <!-- Web/Section/Parameters -->
    <section class="section section--alt" aria-labelledby="param-title">
      <div class="container section__stack">
${heading("Inspection", "What we test, and when.", "param-title")}
        <table class="param-table reveal">
          <thead>
            <tr><th class="t-label" scope="col">Parameter</th><th class="t-label" scope="col">What we check</th><th class="t-label" scope="col">When</th></tr>
          </thead>
          <tbody>
${PARAMS.map(([a, b, c]) => `            <tr><th class="param-table__name" scope="row">${a}</th><td class="param-table__check">${b}</td><td class="param-table__when">${c}</td></tr>`).join("\n")}
          </tbody>
        </table>
      </div>
    </section>

    <!-- Web/Section/Compliance -->
    <section class="section" aria-labelledby="reg-title">
${geo}      <div class="container section__stack">
${heading("Registrations", "Export registrations and certificates.", "reg-title", `
          <p class="t-lead">Numbers are published here as each registration is issued.</p>`)}
        <ul class="reveal">
${REGS.map(([n, d]) => `          <li class="reg-row">
            <div class="reg-row__name"><h3 class="t-title">${n}</h3><p class="reg-row__desc">${d}</p></div>
            <span class="t-label status-badge">Pending</span>
          </li>`).join("\n")}
        </ul>
      </div>
    </section>

` + documentsSection(true) + `
` + close({ title: "Want to test a sample first?", lead: "Tell us the product and grade. We courier a pre-shipment sample for your lab." }),
};

/* ---------------------------------------------------------------- 13 */
const PACKS = [
  ["Woven PP", "PP bags", "Woven PP bags for grains, pulses and oilseeds."],
  ["Mesh · Jute", "Jute &amp; mesh bags", "Breathable bags for onion, potato and fresh produce."],
  ["FIBC", "Jumbo bags", "FIBCs for bulk soybean, corn and feed meal."],
  ["FCL · LCL", "Container loads", "Containers, full or part load."],
];

const logistics = {
  file: "packing-logistics.html", url: "packing-logistics", css: "services", nav: "dark", current: "packing-logistics", preload: "products-hero",
  title: "Export Packing, FCL / LCL Shipping &amp; Incoterms: SK Group",
  desc: "PP, jute, mesh and jumbo bags; FCL and LCL containers; FOB Mundra, JNPT or Chennai or CIF to your port, with full export documentation.",
  ld: webPage("Export packing and shipping from Mundra, JNPT and Chennai.", "packing-logistics"),
  body: darkHero({ mod: "hero--logistics", eyebrow: "Services · Packing &amp; logistics", title: "Export packing and shipping from Mundra, JNPT and Chennai.", lead: "Packed to your brief, loaded and documented, FOB from India or CIF to your port." }) + `
    <!-- Web/Section/Packing -->
    <section class="section" aria-labelledby="pack-title">
${geo}      <div class="container section__stack">
${heading("Packing options", "Packed for the product and the route.", "pack-title")}
        <ul class="cols cols--4">
${PACKS.map(([l, t, d]) => `          <li class="pack-col reveal">
            <span class="t-label">${l}</span>
            <h3 class="t-display-sm">${t}</h3>
            <p>${d}</p>
          </li>`).join("\n")}
        </ul>
      </div>
    </section>

    <!-- Web/Section/Shipping -->
    <section class="section section--alt shipping" aria-labelledby="ship-title">
      <div class="container media-split">
        <img class="media-split__photo reveal" src="assets/img/photos/process.jpg" alt="Containers being loaded at an Indian port" loading="lazy">
        <div class="shipping__text">
${heading("Shipping", "How your cargo moves.", "ship-title")}
          <div class="reveal">
${listCol("Ports of loading", ["Mundra, Gujarat", "JNPT / Nhava Sheva, Mumbai", "Chennai, Tamil Nadu"])}
          </div>
          <div class="reveal">
${listCol("Containers &amp; terms", ["Dry containers; reefers for fresh produce", "FOB Indian port, or CIF to your seaport", "Air freight for samples and perishables"])}
          </div>
        </div>
      </div>
    </section>

` + documentsSection(false) + `
` + close(),
};

/* ---------------------------------------------------------------- 14 */
const REGIONS = [
  ["United Kingdom &amp; Europe", "Loading port: Mundra · JNPT", "Our Birmingham contact handles UK and European buyers."],
  ["Middle East &amp; GCC", "Loading port: Mundra · JNPT", "Short sea routes from India’s west coast."],
  ["South-East &amp; East Asia", "Loading port: Chennai", "East-coast loading for Asian ports."],
  ["Africa", "Loading port: Mundra · JNPT", "CIF quotes to East and West African ports."],
];

const markets = {
  file: "export-markets.html", url: "export-markets", css: "services", nav: "dark", current: "export-markets", preload: "process",
  title: "Export Markets for Indian Agro Products: SK Group",
  // SEO spec marks this description "HOLD until markets are confirmed".
  desc: "Buyers in the UK and beyond, served from India with a UK contact in Birmingham.",
  ld: webPage("Indian agro products for buyers worldwide.", "export-markets"),
  body: darkHero({ mod: "hero--markets", eyebrow: "Services · Export markets", title: "Indian agro products for buyers worldwide.", lead: "We load at three Indian ports and quote CIF to the seaport you name." }) + `
    <!-- Web/Section/Regions -->
    <section class="section" aria-labelledby="regions-title">
${geo}      <div class="container section__stack">
        <div class="section-head reveal">
          <div class="section-heading">
            <p class="t-label eyebrow">Routes</p>
            <h2 class="t-display-xl" id="regions-title">Where our cargo goes.</h2>
          </div>
          <p class="regions__note">Routes shown by loading port. Any seaport on request.</p>
        </div>
        <ol>
${REGIONS.map(([n, port, d], i) => `          <li class="region-row reveal">
            <span class="region-row__num">${pad(i)}</span>
            <h3 class="t-display-lg">${n}</h3>
            <div class="region-row__meta"><span class="t-label">${port}</span><p>${d}</p></div>
          </li>`).join("\n")}
        </ol>
      </div>
    </section>

    <!-- Web/Section/UK desk -->
    <section class="section section--alt" aria-labelledby="uk-title">
      <div class="container media-split media-split--reverse">
        <div class="uk-desk__text reveal">
          <p class="t-label">UK &amp; Europe</p>
          <h2 class="t-display-xl" id="uk-title">A contact in Birmingham, the sourcing in Pune.</h2>
          <p class="t-lead">Talk to us in your time zone; the same team sources, checks and ships from India.</p>
          <p class="uk-desk__phones">UK&nbsp;&nbsp;<a href="tel:+447570294306">+44 7570294306</a>&nbsp;&nbsp;·&nbsp;&nbsp;India&nbsp;&nbsp;<a href="tel:+919527897131">+91 9527897131</a></p>
          <a class="btn btn--ghost" href="contact.html">Contact the export desk <span class="btn__arrow" aria-hidden="true">→</span></a>
        </div>
        <img class="media-split__photo reveal" src="assets/img/photos/about.jpg" alt="" loading="lazy">
      </div>
    </section>

` + close(),
};

/* ---------------------------------------------------------------- 15 */
const VALUES = [
  ["Direct from the farm", "We buy from growers we know, so lots are traceable to where they were grown."],
  ["Matched to your spec", "Grades, moisture and packing agreed in the contract and checked before loading."],
  ["Fewer middlemen", "A shorter chain from field to container."],
  ["Clear paperwork", "Full export documents and plain terms on every order."],
];
const BUYERS = [
  ["process", "Importers", "Container-load supply of pulses, grains, oilseeds and onion."],
  ["products-hero", "Wholesalers", "Consistent grades and packing for repeat distribution."],
  ["feed", "Processors &amp; feed mills", "Spec-matched raw material and feed ingredients."],
];
const OFFICES = [
  ["Birmingham, UK", "Buyer contact for the UK and Europe.", '<a href="tel:+447570294306">+44 7570294306</a> · <a href="https://wa.me/447570294306" target="_blank" rel="noopener">WhatsApp</a>'],
  ["Pune, India", "Sourcing, quality control and export operations.", '<a href="tel:+919527897131">+91 9527897131</a>'],
];

const about = {
  file: "about.html", url: "about", css: "about", nav: "dark", current: "about", preload: "about",
  title: "About SK Group: Grower-Direct Agro Exporter, India &amp; UK",
  desc: "SK Group exports Indian agro products sourced direct from growers, with contacts in Birmingham, UK and Pune, India.",
  ld: [
    { "@context": "https://schema.org", "@type": "AboutPage", name: "About SK Group", url: `${SITE}/about` },
    {
      "@context": "https://schema.org", "@type": "Organization", name: "SK Group", url: SITE, email: "contact@skgrouplimited.com",
      logo: `${SITE}/assets/img/brand/logo-primary-white.svg`,
      contactPoint: [
        { "@type": "ContactPoint", telephone: "+44 7570294306", contactType: "sales", areaServed: "GB" },
        { "@type": "ContactPoint", telephone: "+91 9527897131", contactType: "sales", areaServed: "IN" },
      ],
      address: [
        { "@type": "PostalAddress", addressLocality: "Birmingham", addressCountry: "GB" },
        { "@type": "PostalAddress", addressLocality: "Pune", addressCountry: "IN" },
      ],
    },
  ],
  body: `    <!-- Web/Section/Hero · About -->
    <section class="hero hero--about" aria-labelledby="hero-title">
      <div class="container hero__content">
        <p class="t-label hero__eyebrow">About SK Group</p>
        <h1 class="t-display-2xl hero__title" id="hero-title">Grower-direct agro exports from India.</h1>
        <p class="t-lead hero__lead">We connect Indian growers directly with importers, wholesalers and food processors abroad.</p>
      </div>
    </section>

    <!-- Web/Section/Story -->
    <section class="section" aria-labelledby="story-title">
      <div class="container story__split reveal">
        <h2 class="t-display-xl" id="story-title">From the farm gate to the container.</h2>
        <div class="story__text">
          <p class="t-lead">We know how crops are grown, graded and stored, and how much value is lost when produce passes through too many hands.</p>
          <p class="t-lead">So we built an export business around grower-direct sourcing: fewer middlemen and quality we can vouch for because we see it at origin.</p>
        </div>
      </div>
    </section>

    <!-- Web/Section/Values -->
    <div class="close-wrap">
      <section class="values" aria-labelledby="values-title">
        <div class="container section__stack">
${heading("How we work", "Four things we hold to on every order.", "values-title")}
          <ol class="cols cols--4">
${VALUES.map(([t, d], i) => `            <li class="value-col reveal">
              <span class="value-col__num">${pad(i)}</span>
              <h3 class="t-title">${t}</h3>
              <p>${d}</p>
            </li>`).join("\n")}
          </ol>
        </div>
      </section>
    </div>

    <!-- Web/Section/Buyers -->
    <section class="section section--alt" aria-labelledby="buyers-title">
${geo}      <div class="container section__stack">
${heading("Who we supply", "Built for buyers who order by the container.", "buyers-title")}
        <ul class="cols cols--3">
${BUYERS.map(([img, t, d]) => `          <li class="buyer-card reveal">
            <img class="buyer-card__photo" src="assets/img/photos/${img}.jpg" alt="" loading="lazy">
            <h3 class="t-display-sm">${t}</h3>
            <p>${d}</p>
          </li>`).join("\n")}
        </ul>
      </div>
    </section>

    <!-- Web/Section/Offices -->
    <section class="section" aria-labelledby="offices-title">
      <div class="container section__stack">
${heading("Where to find us", "Two offices, one team.", "offices-title")}
        <ul class="cols cols--2">
${OFFICES.map(([t, d, ph]) => `          <li class="office-card reveal">
            <h3 class="t-display-lg">${t}</h3>
            <p class="office-card__desc">${d}</p>
            <p class="office-card__phone">${ph}</p>
            <a class="office-card__email" href="mailto:contact@skgrouplimited.com">contact@skgrouplimited.com</a>
          </li>`).join("\n")}
        </ul>
      </div>
    </section>

` + close(),
};

/* ---------------------------------------------------------------- 16 */
const FAQ = [
  ["ordering", "Ordering", [
    ["How quickly will I get a quote?", "We reply within 24 hours with specifications and availability."],
    ["Can I get samples before contracting?", "Yes. Pre-shipment samples can be couriered by DHL or FedEx for your lab and grading approval before contract."],
  ]],
  ["shipping", "Shipping &amp; documents", [
    ["Which Incoterms do you offer?", "FOB from Mundra, JNPT or Chennai, and CIF to your seaport."],
    ["Which documents do you provide?", "Commercial invoice, packing list, clean on-board bill of lading, certificate of origin, phytosanitary certificate, and third-party inspection certificates on request."],
  ]],
  ["payment", "Payment", [
    ["What payment terms do you accept?", "An irrevocable confirmed letter of credit at sight, or an advance T/T deposit with the balance against the bill of lading."],
  ]],
  ["quality", "Products &amp; quality", [
    ["Can you pack to our specification?", "Yes: PP, jute, mesh or jumbo bags, or bulk, with your marking."],
    ["Do you supply products that are not listed?", "Yes. Send the product, grade and destination port and we will source it from across India."],
  ]],
];
const plain = (s) => s.replace(/&amp;/g, "&");
let qn = 0;

const faq = {
  file: "faq.html", url: "faq", css: "faq", nav: "light", current: "faq",
  title: "Importing Agro Products from India: Buyer FAQ",
  desc: "Incoterms, samples, documents and payment terms for buying pulses, grains, spices and feed from SK Group in India.",
  ld: {
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: FAQ.flatMap(([, , qs]) => qs.map(([q, a]) => ({ "@type": "Question", name: plain(q), acceptedAnswer: { "@type": "Answer", text: plain(a) } }))),
  },
  body: lightHero({ eyebrow: "FAQ", title: "Questions buyers ask before they order.", lead: "Incoterms, samples, documents and payment, answered plainly." }) + `
    <!-- Web/Section/Answers -->
    <section class="section" aria-label="Answers">
${geo}      <div class="container aside-split">
        <aside class="aside-split__aside faq-topics" aria-labelledby="topics-title">
          <p class="t-label" id="topics-title">Topics</p>
          <ul>
${FAQ.map(([id, t]) => `            <li><a href="#${id}">${t}</a></li>`).join("\n")}
          </ul>
          <div class="faq-aside__help">
            <h2 class="t-title">Still have a question?</h2>
            <p>Email, phone or WhatsApp the export desk.</p>
            <a class="btn btn--primary-light" href="contact.html">Contact us</a>
          </div>
        </aside>
        <div class="faq-groups">
${FAQ.map(([id, t, qs]) => `          <section class="faq-group" id="${id}" aria-labelledby="${id}-title">
            <h2 class="t-label" id="${id}-title">${t}</h2>
            <div data-faq="multi">
${qs.map(([q, a]) => { qn++; return `              <div class="faq-item is-open">
                <button class="faq-item__q" type="button" aria-expanded="true" aria-controls="faq-a${qn}" id="faq-q${qn}">
                  <span class="t-title">${q}</span><span class="faq-item__icon" aria-hidden="true"></span>
                </button>
                <div class="faq-item__a" id="faq-a${qn}" role="region" aria-labelledby="faq-q${qn}"><div><p>${a}</p></div></div>
              </div>`; }).join("\n")}
            </div>
          </section>`).join("\n")}
        </div>
      </div>
    </section>

` + close({ title: "Still have a question?", lead: "Talk to our team in the UK or India by email, phone or WhatsApp." }),
};

/* ---------------------------------------------------------------- forms */
const field = ({ id, label, type = "text", required, placeholder, autocomplete, tag = "input", options }) => {
  const req = required ? " required" : "";
  const ac = autocomplete ? ` autocomplete="${autocomplete}"` : "";
  let control;
  if (tag === "textarea") control = `<textarea class="input" id="${id}" name="${id}" rows="4" placeholder="${placeholder}"${req}></textarea>`;
  else if (tag === "select") control = `<select class="input" id="${id}" name="${id}"${req}>
                <option value="">${placeholder}</option>
${options.map((o) => `                <option>${o}</option>`).join("\n")}
              </select>`;
  else control = `<input class="input" id="${id}" name="${id}" type="${type}" placeholder="${placeholder}"${ac}${req}>`;
  return `            <div class="field">
              <label class="field__label" for="${id}">${label}${required ? " *" : ""}</label>
              ${control}
              <p class="field__error" id="${id}-error" aria-live="polite"></p>
            </div>`;
};
const honeypot = `            <div class="hp-field" aria-hidden="true"><label for="company_website">Leave this empty</label><input id="company_website" name="company_website" type="text" tabindex="-1" autocomplete="off"></div>`;

const contact = {
  file: "contact.html", url: "contact", css: "forms", nav: "light", current: "contact",
  title: "Contact SK Group: Export Desk, UK &amp; India",
  desc: "Email, phone or WhatsApp the SK Group export desk in Birmingham and Pune for specs and availability.",
  ld: { "@context": "https://schema.org", "@type": "ContactPage", name: "Contact SK Group", url: `${SITE}/contact` },
  body: lightHero({ eyebrow: "Contact", title: "Talk to our export desk.", lead: "Specs and availability for soybean, pulses, onion, grains and more, from our team in the UK and India." }) + `
    <!-- Web/Section/Contact -->
    <section class="section" aria-labelledby="form-title">
${geo}      <div class="container form-split">
        <form class="form-card reveal" action="https://api.web3forms.com/submit" method="POST" data-form novalidate>
          <input type="hidden" name="access_key" value="7b232f08-4607-424b-9c2d-df01524f47df">
          <input type="hidden" name="subject" value="New enquiry from the SK Group website">
          <input type="hidden" name="from_name" value="SK Group website">
          <input type="hidden" name="redirect" value="https://www.skgrouplimited.com/thank-you.html">
          <h2 class="t-display-md" id="form-title">Send an enquiry</h2>
          <div class="form-row">
${field({ id: "name", label: "Full name", required: true, placeholder: "Your name", autocomplete: "name" })}
${field({ id: "email", label: "Business email", type: "email", required: true, placeholder: "name@company.com", autocomplete: "email" })}
          </div>
${field({ id: "product", label: "Product of interest", tag: "select", placeholder: "Select a product", options: [...CATEGORIES.map((c) => c.name), "Other / not listed"] })}
${field({ id: "message", label: "Message", tag: "textarea", placeholder: "Grade, packing and destination port" })}
${honeypot}
          <div class="form-submit">
            <button class="btn btn--primary-light" type="submit">Send enquiry</button>
            <p>* Required. We reply within 24 hours.</p>
          </div>
          <p class="form-status" data-form-status role="alert"></p>
        </form>
        <div class="contact-details reveal">
          <div class="info-row"><span class="t-label">Email</span><a class="info-row__value" href="mailto:contact@skgrouplimited.com">contact@skgrouplimited.com</a></div>
          <div class="info-row"><span class="t-label">UK · WhatsApp</span><a class="info-row__value" href="https://wa.me/447570294306" target="_blank" rel="noopener">+44 7570294306</a></div>
          <div class="info-row"><span class="t-label">India</span><a class="info-row__value" href="tel:+919527897131">+91 9527897131</a></div>
          <div class="info-row"><span class="t-label">Offices</span><span class="info-row__value">Birmingham, UK · Pune, India</span></div>
          <div class="quote-card">
            <h2 class="t-display-sm">Need a formal quote?</h2>
            <p>Use the quote form to send your product and destination port.</p>
            <a class="btn btn--primary-light" href="quote.html">Request a quote</a>
          </div>
        </div>
      </div>
    </section>
`,
};

const quote = {
  file: "quote.html", url: "quote", css: "forms", nav: "light", current: "quote",
  title: "Request an FOB / CIF Quote for Indian Agro Products",
  desc: "Send the product and destination port; SK Group replies with specifications and availability within 24 hours.",
  ld: webPage("Request an export quote.", "quote"),
  body: lightHero({ eyebrow: "Request a quote", title: "Request an export quote.", lead: "Specifications and availability within 24 hours." }) + `
    <!-- Web/Section/Quote -->
    <section class="section" aria-labelledby="quote-form-title">
${geo}      <div class="container form-split">
        <form class="form-card reveal" action="https://api.web3forms.com/submit" method="POST" data-form novalidate aria-labelledby="quote-form-title">
          <input type="hidden" name="access_key" value="7b232f08-4607-424b-9c2d-df01524f47df">
          <input type="hidden" name="subject" value="New quote request from the SK Group website">
          <input type="hidden" name="from_name" value="SK Group website">
          <input type="hidden" name="redirect" value="https://www.skgrouplimited.com/thank-you.html">
          <h2 class="sr-only" id="quote-form-title">Quote request</h2>
          <p class="t-label form-card__step">01 · What you need</p>
          <div class="form-row">
${field({ id: "product", label: "Product", required: true, placeholder: "e.g. Kabuli chickpeas" })}
${field({ id: "port", label: "Destination port", required: true, placeholder: "e.g. Felixstowe, UK" })}
          </div>
          <hr class="form-card__divider">
          <p class="t-label form-card__step">02 · Your details</p>
          <div class="form-row">
${field({ id: "name", label: "Full name", required: true, placeholder: "Your name", autocomplete: "name" })}
${field({ id: "email", label: "Business email", type: "email", required: true, placeholder: "name@company.com", autocomplete: "email" })}
          </div>
${field({ id: "message", label: "Message", tag: "textarea", placeholder: "Grade, packing or documents you need" })}
${honeypot}
          <div class="form-submit">
            <button class="btn btn--primary-light" type="submit">Request my quote</button>
            <p>* Required. We reply within 24 hours.</p>
          </div>
          <p class="form-status" data-form-status role="alert"></p>
        </form>
        <aside class="next-card reveal" aria-labelledby="next-title">
          <h2 class="t-display-sm" id="next-title">What happens next</h2>
          <ol>
${["We check availability with growers for your grade.", "You receive specs and availability within 24 hours.", "We courier a pre-shipment sample for your approval."].map((t, i) => `            <li class="next-step"><span class="next-step__num">${pad(i)}</span><span>${t}</span></li>`).join("\n")}
          </ol>
          <div class="next-card__talk">
            <p class="t-label">Prefer to talk?</p>
            <a class="next-card__phone" href="https://wa.me/447570294306" target="_blank" rel="noopener">+44 7570294306 (WhatsApp)</a>
            <a class="next-card__email" href="mailto:contact@skgrouplimited.com">contact@skgrouplimited.com</a>
          </div>
        </aside>
      </div>
    </section>
`,
};

const thanks = {
  file: "thank-you.html", url: "thank-you", css: "forms", nav: "light", current: "", noindex: true,
  title: "Enquiry received: SK Group",
  desc: "Thank you. Our export desk will reply within 24 hours.",
  body: `    <!-- Web/Section/Hero · Thank You -->
    <section class="thanks" aria-labelledby="hero-title">
      <span class="geo geo--ring geo-tr" aria-hidden="true"></span>
      <span class="geo geo--dot geo-bl" aria-hidden="true"></span>
      <div class="container thanks__inner">
        <span class="thanks__tick" aria-hidden="true">✓</span>
        <p class="t-label">Enquiry received</p>
        <h1 class="t-display-2xl" id="hero-title">Thank you. We're on it.</h1>
        <p class="t-lead">Our export desk will reply within 24 hours with specifications and availability.</p>
        <div class="thanks__actions">
          <a class="btn btn--primary-light" href="index.html">Back to home</a>
          <a class="btn btn--secondary-light" href="products.html">Browse products <span class="btn__arrow" aria-hidden="true">→</span></a>
        </div>
        <p class="t-label thanks__fast">Need it faster? <a href="https://wa.me/447570294306" target="_blank" rel="noopener">WhatsApp +44 7570294306</a></p>
      </div>
    </section>
`,
};

/* ---------------------------------------------------------------- legal */
const legalPage = ({ file, url, title, desc, h1, intro, clauses }) => ({
  file, url, css: "legal", nav: "light", current: "", title, desc,
  ld: webPage(h1, url),
  body: lightHero({ eyebrow: "Legal", title: h1, legal: true }) + `
    <!-- Web/Section/Content -->
    <section class="section" aria-label="${h1}">
${geo}      <div class="container aside-split aside-split--legal">
        <nav class="aside-split__aside legal-nav" aria-labelledby="legal-nav-title">
          <p class="t-label" id="legal-nav-title">Legal</p>
          <ul>
            <li><a href="terms.html"${file === "terms.html" ? ' aria-current="page"' : ""}>Terms &amp; conditions</a></li>
            <li><a href="privacy.html"${file === "privacy.html" ? ' aria-current="page"' : ""}>Privacy policy</a></li>
          </ul>
          <p class="t-label legal-nav__note">Draft for legal review before publishing.</p>
        </nav>
        <div class="legal-body">
          <p class="t-lead">${intro}</p>
${clauses.map(([t, d], i) => `          <section class="clause reveal">
            <h2 class="t-display-sm">${pad(i)}&nbsp;&nbsp;${t}</h2>
            <p>${d}</p>
          </section>`).join("\n")}
        </div>
      </div>
    </section>
`,
});

const terms = legalPage({
  file: "terms.html", url: "terms", title: "Terms &amp; Conditions: SK Group", h1: "Terms &amp; Conditions.",
  desc: "Terms for quotations, orders, samples, payment, shipping and claims with SK Group.",
  intro: "These terms apply to quotations, orders and shipments made by SK Group to buyers.",
  clauses: [
    ["Quotations", "Quotes are valid for the period stated on them and subject to availability when the order is confirmed."],
    ["Orders &amp; specifications", "An order is confirmed by a signed contract or proforma invoice stating product, grade, quantity, packing, Incoterm, port and shipment window."],
    ["Samples &amp; quality", "Pre-shipment samples may be supplied for approval. Product is supplied to the agreed contract specification; third-party inspection can be arranged on request."],
    ["Payment", "Irrevocable confirmed letter of credit at sight, or advance T/T deposit with the balance against the bill of lading, as stated in the contract."],
    ["Shipping &amp; risk", "Risk passes under the agreed Incoterm (FOB or CIF). Shipment dates depend on vessel availability and port conditions."],
    ["Claims", "Quality or quantity claims must be raised in writing with evidence within the period stated in the contract."],
    ["Governing law", "These terms and any contract are governed by the law stated in the contract."],
  ],
});

const privacy = legalPage({
  file: "privacy.html", url: "privacy", title: "Privacy Policy: SK Group", h1: "Privacy Policy.",
  desc: "How SK Group collects and uses the details you send through enquiry and quote forms.",
  intro: "How SK Group collects and uses personal information when you visit skgrouplimited.com or send an enquiry.",
  clauses: [
    ["Information we collect", "Name, business email, product of interest, destination port and message, when you use our forms."],
    ["How we use it", "To reply to your enquiry, prepare quotations and manage orders. We do not sell your data or send unsolicited marketing."],
    ["Form processing", "Enquiry forms are delivered to our inbox through a third-party form service acting on our behalf."],
    ["Analytics &amp; cookies", "We use Google Tag Manager and analytics to understand site use. You can decline non-essential cookies."],
    ["Retention", "Enquiry records are kept only as long as needed for these purposes and for legal or accounting requirements."],
    ["Your rights", "You can ask to access, correct or delete your data, or object to its use, under applicable law including UK GDPR."],
    ["Contact", 'Email <a class="link-inline" href="mailto:contact@skgrouplimited.com">contact@skgrouplimited.com</a> for any privacy request.'],
  ],
});

module.exports = [exportProcess, quality, logistics, markets, about, faq, contact, quote, thanks, terms, privacy];
