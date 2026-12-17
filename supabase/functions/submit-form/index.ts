// SK Group: the only way a website form reaches the inbox.
// Contact, quote and pop-up forms post here. In order: honeypot → field checks → the email's
// domain must exist → limits + save (submit_form in supabase/limits.sql) → one email via Resend.
// Secrets: RESEND_API_KEY, FORM_FROM_EMAIL, FORM_TO_EMAIL. Setup: docs/LAUNCH.md.

const SITE = "https://www.skgrouplimited.com";
const ORIGINS = [SITE, "https://skgrouplimited.com", "http://localhost:5520", "http://localhost:8080"];
const MAX_BODY = 20_000; // bytes
const TITLES: Record<string, string> = { contact: "New enquiry", quote: "New quote request", popup: "New enquiry (pop-up)" };
// Same lengths as the database columns
const MAX_LENGTH: Record<string, number> = { name: 120, email: 200, product: 120, port: 120, message: 4000, page: 300 };

const env = (name: string) => Deno.env.get(name) ?? "";
const SERVER_KEY: string = JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}").default || env("SUPABASE_SERVICE_ROLE_KEY");

class Refused extends Error {
  constructor(public status: number, message: string, public field?: string) { super(message); }
}

/** Cloudflare sets cf-connecting-ip itself. The start of x-forwarded-for is whatever the caller typed, so only its end is used. */
function clientIp(req: Request): string {
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",").pop() || "unknown";
  return ip.trim().toLowerCase();
}

/** One IPv6 customer owns a whole /64, so count that as one address. */
function ipBucket(ip: string): string {
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return mapped[1];
  if (!ip.includes(":")) return ip;
  const [head, tail = ""] = ip.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const zeros = ip.includes("::") ? Array(Math.max(0, 8 - left.length - right.length)).fill("0") : [];
  return [...left, ...zeros, ...right].slice(0, 4).map((p) => p.replace(/^0+(?=.)/, "")).join(":");
}

async function hash(value: string): Promise<string> {
  const bytes = (s: string) => new TextEncoder().encode(s);
  const key = await crypto.subtle.importKey("raw", bytes(SERVER_KEY), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, bytes(value));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

type Dns = { Status: number; Answer?: { type: number; data: string }[] };
async function lookup(domain: string, type: string): Promise<Dns> {
  const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=${type}`, {
    headers: { Accept: "application/dns-json" },
    signal: AbortSignal.timeout(2500),
  });
  if (!res.ok) throw new Error(`DNS lookup failed: ${res.status}`);
  return await res.json();
}

/** False only when DNS clearly says the domain can't get mail. If DNS itself is down, let it through: the limits still apply. */
async function domainTakesMail(domain: string): Promise<boolean> {
  try {
    const mx = await lookup(domain, "MX");
    if (mx.Status === 3) return false; // no such domain
    if (mx.Status !== 0) return true; // DNS trouble, not an answer
    const hosts = (mx.Answer ?? []).filter((a) => a.type === 15).map((a) => a.data.trim());
    if (hosts.length) return hosts.some((h) => !/^\d+\s+\.$/.test(h)); // "0 ." means "accepts no mail"
    // No MX record: mail goes to the domain's own address, if it has one
    const addresses = await Promise.all([lookup(domain, "A"), lookup(domain, "AAAA")]);
    return addresses.some((r) => r.Status !== 0 || (r.Answer ?? []).some((a) => a.type === 1 || a.type === 28));
  } catch (err) {
    console.warn("[submit-form] domain check skipped:", err);
    return true;
  }
}

async function readFields(req: Request): Promise<Record<string, string>> {
  if (Number(req.headers.get("content-length")) > MAX_BODY) throw new Refused(413, "That message is too long.");
  const body = await req.arrayBuffer();
  if (body.byteLength > MAX_BODY) throw new Refused(413, "That message is too long.");
  const type = req.headers.get("content-type") ?? "";
  try {
    const copy = new Response(body, { headers: { "Content-Type": type } });
    const entries = type.includes("application/json") ? Object.entries(await copy.json()) : [...(await copy.formData())];
    return Object.fromEntries(entries.filter(([, v]) => typeof v === "string").map(([k, v]) => [k, (v as string).trim()]));
  } catch {
    throw new Refused(400, "The form could not be read. Please try again.");
  }
}

async function saveWithinLimits(form: string, ip: string, email: string, row: Record<string, string | null>) {
  const headers: Record<string, string> = { "Content-Type": "application/json", apikey: SERVER_KEY };
  if (!SERVER_KEY.startsWith("sb_")) headers.Authorization = `Bearer ${SERVER_KEY}`; // legacy service_role key
  const res = await fetch(`${env("SUPABASE_URL")}/rest/v1/rpc/submit_form`, {
    method: "POST",
    headers,
    body: JSON.stringify({ p_form: form, p_ip_hash: await hash("ip:" + ip), p_email_hash: await hash("email:" + email), p_row: row }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`submit_form ${res.status}: ${await res.text()}`);
  return await res.json() as { status: "saved" | "limited"; send_email?: boolean; hold?: string | null };
}

async function sendEmail(form: string, row: Record<string, string | null>) {
  const oneLine = (s: string | null) => (s ?? "").replace(/[\r\n]+/g, " ");
  const lines = ["name", "email", "product", "port", "page", "country"].filter((k) => row[k]).map((k) => `${k}: ${oneLine(row[k])}`);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env("RESEND_API_KEY")}` },
    body: JSON.stringify({
      from: env("FORM_FROM_EMAIL"),
      to: [env("FORM_TO_EMAIL")],
      reply_to: row.email,
      subject: `${TITLES[form]} from ${oneLine(row.name)}`,
      text: lines.join("\n") + (row.message ? `\n\n${row.message}` : ""),
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
}

async function handle(req: Request): Promise<void> {
  const f = await readFields(req);
  if (f.botcheck || f.company_website) return; // bot: looks like it worked, nothing happens

  const form = f.form ?? "";
  if (!Object.hasOwn(TITLES, form)) throw new Refused(400, "Unknown form.");
  if (form === "popup") f.name = "(pop-up)";
  for (const field of form === "quote" ? ["name", "email", "product", "port"] : ["name", "email"]) {
    if (!f[field]) throw new Refused(422, "Please fill in this field.", field);
  }
  for (const [field, max] of Object.entries(MAX_LENGTH)) {
    if ((f[field] ?? "").length > max) throw new Refused(422, `Please keep this under ${max} characters.`, field);
  }

  const email = f.email.toLowerCase();
  const parts = email.match(/^([^\s@<>,;:"]+)@([^\s@<>,;:"\/\\?#]+\.[^\s@<>,;:"\/\\?#.]{2,})$/);
  let domain = "";
  try { domain = parts ? new URL("http://" + parts[2]).hostname : ""; } catch { /* not a domain */ }
  if (!parts || !domain) throw new Refused(422, "Please enter a valid email address.", "email");
  if (!(await domainTakesMail(domain))) {
    throw new Refused(422, "That email domain doesn't exist or can't receive mail. Please check the spelling.", "email");
  }

  const row = {
    name: f.name, email, product: f.product || null, port: f.port || null, message: f.message || null,
    page: f.page || null, country: /^[A-Z]{2}$/.test(f.country ?? "") ? f.country : null,
  };
  // name+anything@… is the same inbox as name@…
  const person = parts[1].replace(/(.)\+.*$/, "$1") + "@" + domain;
  const result = await saveWithinLimits(form, ipBucket(clientIp(req)), person, row);
  if (result.status === "limited") {
    throw new Refused(429, "Too many enquiries from you today or in the last hour. Please try again later or email info@skgrouplimited.com.");
  }

  // The enquiry is saved by now, so an email problem must not tell the visitor to send it again
  if (!result.send_email) return console.warn("[submit-form] saved without email:", result.hold);
  try { await sendEmail(form, row); } catch (err) { console.error("[submit-form] saved, but the email failed:", err); }
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const cors: Record<string, string> = { Vary: "Origin" };
  if (ORIGINS.includes(origin)) {
    cors["Access-Control-Allow-Origin"] = origin;
    cors["Access-Control-Allow-Headers"] = "content-type, accept";
    cors["Access-Control-Allow-Methods"] = "POST";
  }
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: cors });

  // The site's script asks for JSON; a browser without JavaScript gets a page instead
  const wantsJson = (req.headers.get("accept") ?? "").includes("application/json");
  try {
    await handle(req);
    if (wantsJson) return Response.json({ success: true }, { headers: cors });
    return new Response(null, { status: 303, headers: { ...cors, Location: `${SITE}/thank-you.html` } });
  } catch (err) {
    const known = err instanceof Refused;
    if (!known) console.error("[submit-form]", err);
    const status = known ? err.status : 503;
    const message = known ? err.message : "Sorry, that didn't send. Please email info@skgrouplimited.com or try again.";
    if (wantsJson) return Response.json({ success: false, message, field: known ? err.field : undefined }, { status, headers: cors });
    if (!known) return new Response(null, { status: 303, headers: { ...cors, Location: `${SITE}/500.html` } });
    return new Response(message, { status, headers: cors });
  }
});
