import { lookup } from "dns/promises";
import type { Finding, Metric, ScanResult, Status } from "./scan-types";

/* ---------------------------------------------------------------- helpers */

const UA = "Mozilla/5.0 (Linux; Android 11; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36 HjemmesideTjek/1.0 (+https://www.hjemmeside-tjekket.dk)";

export async function withTimeout<T>(p: (signal: AbortSignal) => Promise<T>, ms: number): Promise<T> {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    return await p(c.signal);
  } finally {
    clearTimeout(t);
  }
}

/** Afvis domæner, der peger på interne adresser (beskytter serveren mod misbrug) */
async function isPublicHost(url: string) {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    const addrs = await lookup(u.hostname, { all: true });
    return addrs.every(({ address: a }) =>
      !/^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(a) &&
      !/^(::1|::ffff:|fc|fd|fe80)/i.test(a)
    );
  } catch {
    return false;
  }
}

/** Hent en offentlig adresse og følg omdirigeringer manuelt, så hvert hop tjekkes */
async function safeFetch(url: string, ms = 10000, maxBytes = 1_500_000) {
  let current = url;
  let res: Response | null = null;
  for (let hop = 0; hop < 5; hop++) {
    if (!(await isPublicHost(current))) throw new Error("Ikke en offentlig adresse");
    const target = current;
    res = await withTimeout(
      (signal) => fetch(target, { signal, redirect: "manual", headers: { "User-Agent": UA, "Accept-Language": "da,en;q=0.8" } }),
      ms
    );
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      current = new URL(loc, current).toString();
      continue;
    }
    break;
  }
  if (!res) throw new Error("Intet svar");
  const text = (await res.text()).slice(0, maxBytes);
  return { status: res.status, headers: res.headers, finalUrl: current, text };
}

const ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rarr: "→", larr: "←",
  aelig: "æ", oslash: "ø", aring: "å", AElig: "Æ", Oslash: "Ø", Aring: "Å", auml: "ä", ouml: "ö", uuml: "ü",
  eacute: "é", hellip: "…", laquo: "«", raquo: "»", copy: "©", reg: "®", trade: "™", bull: "•", middot: "·",
};
export function decode(s: string) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n] ?? m)
    .replace(/\s+/g, " ")
    .trim();
}

const sec = (ms: number) => `${(ms / 1000).toLocaleString("da-DK", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} sek.`;
const mb = (bytes: number) =>
  bytes >= 1_000_000
    ? `${(bytes / 1_000_000).toLocaleString("da-DK", { maximumFractionDigits: 1 })} MB`
    : `${Math.round(bytes / 1000)} KB`;
const fromScore = (s: number | null | undefined): Status => (s == null ? "ok" : s >= 0.9 ? "ok" : s >= 0.5 ? "warn" : "bad");
const worst = (list: Status[]): Status => (list.includes("bad") ? "bad" : list.includes("warn") ? "warn" : "ok");

/* ------------------------------------------------------------ PageSpeed */

type Audit = {
  id: string;
  title?: string;
  score: number | null;
  scoreDisplayMode?: string;
  displayValue?: string;
  numericValue?: number;
  metricSavings?: Record<string, number>;
  details?: {
    type?: string;
    overallSavingsMs?: number;
    overallSavingsBytes?: number;
    data?: string;
    items?: { url?: string; entity?: string | { text?: string }; transferSize?: number }[];
  };
};
type Psi = {
  lighthouseResult?: {
    categories: Record<string, { score: number | null }>;
    audits: Record<string, Audit>;
  };
  loadingExperience?: { overall_category?: string; metrics?: Record<string, { percentile?: number; category?: string }> };
  error?: { message?: string };
};

export async function runPsi(url: string) {
  const params = new URLSearchParams({ url, strategy: "mobile", locale: "da" });
  for (const c of ["performance", "seo", "accessibility", "best-practices"]) params.append("category", c);
  if (process.env.PAGESPEED_API_KEY) params.set("key", process.env.PAGESPEED_API_KEY);
  const res = await withTimeout(
    (signal) => fetch(`https://www.googleapis.com/pagespeedonline/v5/runPagespeed?${params}`, { signal }),
    55000
  );
  const json = (await res.json()) as Psi;
  if (!res.ok || !json.lighthouseResult) throw new Error(json.error?.message || `PageSpeed ${res.status}`);
  return json;
}

/** Hastighedsproblemer samlet i temaer, som en kunde forstår */
const speedThemes: { id: string; title: string; okTitle: string; why: string; audits: string[] }[] = [
  {
    id: "images",
    okTitle: "Billederne er lette",
    title: "Billederne er for tunge",
    why: "Store billeder er den hyppigste grund til langsomme sider. De kan næsten altid gøres meget mindre uden at se dårligere ud.",
    audits: ["uses-optimized-images", "modern-image-formats", "uses-responsive-images", "offscreen-images", "efficient-animated-content", "image-delivery-insight", "lcp-lazy-loaded", "prioritize-lcp-image"],
  },
  {
    id: "code",
    okTitle: "Koden er slank",
    title: "Der hentes kode, siden ikke bruger",
    why: "Telefonen skal hente og læse kode, før siden kan vises. Overflødige skabeloner og plugins gør det langsomt.",
    audits: ["unused-javascript", "unused-css-rules", "unminified-javascript", "unminified-css", "legacy-javascript", "legacy-javascript-insight", "duplicated-javascript", "duplicated-javascript-insight"],
  },
  {
    id: "blocking",
    okTitle: "Intet forsinker visningen",
    title: "Filer forsinker, at siden bliver vist",
    why: "Nogle filer skal være hentet, før noget som helst vises. Imens ser den besøgende en hvid skærm.",
    audits: ["render-blocking-resources", "render-blocking-insight", "font-display", "font-display-insight", "redirects", "network-dependency-tree-insight"],
  },
  {
    id: "server",
    okTitle: "Serveren svarer hurtigt",
    title: "Serveren svarer langsomt",
    why: "Når serveren er langsom, venter alt andet. Det skyldes typisk billig eller overbelastet hosting.",
    audits: ["server-response-time", "document-latency-insight", "uses-text-compression"],
  },
  {
    id: "thirdparty",
    okTitle: "Eksterne værktøjer bremser ikke",
    title: "Eksterne værktøjer bremser siden",
    why: "Chat, kort, videoer og sporingskoder fra andre firmaer kan tilsammen gøre siden markant langsommere.",
    audits: ["third-party-summary", "third-parties-insight", "third-party-facades"],
  },
  {
    id: "cpu",
    okTitle: "Telefonen har let ved siden",
    title: "Telefonen skal arbejde hårdt",
    why: "Mens telefonen arbejder, reagerer siden ikke, når man trykker. Det føles som om, siden hænger.",
    audits: ["bootup-time", "mainthread-work-breakdown", "dom-size", "dom-size-insight"],
  },
  {
    id: "cache",
    okTitle: "Gentagne besøg er hurtige",
    title: "Gentagne besøg henter alt forfra",
    why: "Når browseren ikke må gemme filer, er siden lige så langsom anden gang, man besøger den.",
    audits: ["uses-long-cache-ttl", "cache-insight"],
  },
];

function savingsMs(a: Audit) {
  const fromMetrics = a.metricSavings ? Math.max(0, ...Object.entries(a.metricSavings).filter(([k]) => k === "LCP" || k === "FCP").map(([, v]) => v || 0)) : 0;
  return Math.max(a.details?.overallSavingsMs ?? 0, fromMetrics);
}
function relevant(a: Audit | undefined): a is Audit {
  return !!a && a.score !== null && a.scoreDisplayMode !== "notApplicable" && a.scoreDisplayMode !== "informative" && a.scoreDisplayMode !== "manual";
}

function psiFindings(psi: Psi) {
  const lh = psi.lighthouseResult!;
  const a = lh.audits;
  const out: Finding[] = [];
  const metrics: Metric[] = [];

  const lcp = a["largest-contentful-paint"];
  const fcp = a["first-contentful-paint"];
  const tbt = a["total-blocking-time"];
  const cls = a["cumulative-layout-shift"];
  const si = a["speed-index"];
  const weight = a["total-byte-weight"];
  const requests = a["network-requests"]?.details?.items?.length;

  if (fcp?.numericValue != null) metrics.push({ id: "fcp", label: "Første indhold vises", value: sec(fcp.numericValue), status: fromScore(fcp.score) });
  if (lcp?.numericValue != null) metrics.push({ id: "lcp", label: "Hele indholdet vises", value: sec(lcp.numericValue), status: fromScore(lcp.score) });
  if (si?.numericValue != null) metrics.push({ id: "si", label: "Siden ser færdig ud", value: sec(si.numericValue), status: fromScore(si.score) });
  if (tbt?.numericValue != null) metrics.push({ id: "tbt", label: "Låst under indlæsning", value: `${Math.round(tbt.numericValue).toLocaleString("da-DK")} ms`, status: fromScore(tbt.score) });
  if (cls?.numericValue != null) metrics.push({ id: "cls", label: "Indhold der hopper", value: cls.numericValue.toLocaleString("da-DK", { maximumFractionDigits: 2, minimumFractionDigits: 2 }), status: fromScore(cls.score) });
  if (weight?.numericValue != null) metrics.push({ id: "weight", label: "Sidens vægt", value: mb(weight.numericValue), status: weight.numericValue > 4_000_000 ? "bad" : weight.numericValue > 2_000_000 ? "warn" : "ok" });
  if (requests) metrics.push({ id: "requests", label: "Antal filer", value: String(requests), status: requests > 150 ? "bad" : requests > 80 ? "warn" : "ok" });

  // Hovedmålinger som fund
  if (lcp?.numericValue != null) {
    const st = fromScore(lcp.score);
    out.push({
      id: "lcp", group: "speed", status: st, fix: "speed",
      title: st === "ok" ? "Indholdet vises hurtigt på mobil" : "Indholdet vises for langsomt på mobil",
      info: `Det tager ${sec(lcp.numericValue)}, før hele indholdet er vist. Google anbefaler under 2,5 sek.`,
      why: st === "ok" ? undefined : "Mange besøgende giver op, før siden er vist, og Google placerer hurtige sider højere, især på mobil.",
    });
  }
  if (tbt?.numericValue != null) {
    const st = fromScore(tbt.score);
    out.push({
      id: "tbt", group: "speed", status: st, fix: "speed",
      title: st === "ok" ? "Siden reagerer hurtigt, når man trykker" : "Siden hænger, når man prøver at trykke",
      info: `Siden er låst i ${Math.round(tbt.numericValue).toLocaleString("da-DK")} ms, mens den indlæses. Under 200 ms er godt.`,
      why: st === "ok" ? undefined : "Hvis knapper og menuer ikke reagerer med det samme, trykker folk igen eller forlader siden.",
    });
  }
  if (cls?.numericValue != null) {
    const st = fromScore(cls.score);
    out.push({
      id: "cls", group: "speed", status: st, fix: "speed",
      title: st === "ok" ? "Indholdet står stille, mens siden indlæses" : "Indholdet hopper rundt, mens siden indlæses",
      info: `Google måler ${cls.numericValue.toLocaleString("da-DK", { maximumFractionDigits: 2, minimumFractionDigits: 2 })}. Under 0,10 er godt.`,
      why: st === "ok" ? undefined : "Når tekst og knapper flytter sig, trykker folk forkert. Det virker uprofessionelt.",
    });
  }

  // Temaer
  for (const t of speedThemes) {
    const list = t.audits.map((id) => a[id]).filter(relevant);
    if (!list.length) continue;
    let st = worst(list.map((x) => fromScore(x.score)));
    const totalBytes = weight?.numericValue ?? 0;
    // En meget tung side er næsten altid billeder, også selvom Google kun giver en mild vurdering
    if (t.id === "images" && totalBytes > 4_000_000) st = "bad";
    else if (t.id === "images" && totalBytes > 2_500_000 && st === "ok") st = "warn";
    const save = Math.max(0, ...list.map(savingsMs));
    const bytes = Math.max(0, ...list.map((x) => x.details?.overallSavingsBytes ?? 0));
    let info = st === "ok" ? "Ingen problemer fundet." : "";
    if (st !== "ok") {
      const parts = [];
      if (t.id === "server" && a["server-response-time"]?.numericValue) parts.push(`Serveren bruger ${sec(a["server-response-time"].numericValue)} på at svare.`);
      if (t.id === "thirdparty") {
        const ents = (a["third-party-summary"]?.details?.items ?? [])
          .map((i) => (typeof i.entity === "string" ? i.entity : i.entity?.text))
          .filter((x): x is string => !!x)
          .slice(0, 3);
        if (ents.length) parts.push(`Fx ${ents.join(", ")}.`);
      }
      if (t.id === "images" && totalBytes > 2_500_000) parts.push(`Siden vejer ${mb(totalBytes)} i alt. Under 2 MB er godt.`);
      if (bytes > 50_000) parts.push(`${mb(bytes)} kan spares.`);
      if (t.id === "cpu" && a["bootup-time"]?.numericValue) parts.push(`Telefonen bruger ${sec(a["bootup-time"].numericValue)} på at køre sidens kode.`);
      if (t.id === "cache") {
        const n = (a["uses-long-cache-ttl"] ?? a["cache-insight"])?.details?.items?.length;
        if (n) parts.push(`${n} filer må ikke gemmes i browseren.`);
      }
      if (!parts.length) {
        const n = Math.max(0, ...list.map((x) => x.details?.items?.length ?? 0));
        if (n) parts.push(`Google fandt ${n} ${n === 1 ? "fil" : "filer"}, der giver problemer.`);
      }
      info = parts.join(" ") || "Google anbefaler at rette det.";
    }
    out.push({
      id: `speed-${t.id}`, group: "speed", status: st, fix: "speed",
      title: st === "ok" ? t.okTitle : t.title,
      info,
      why: st === "ok" ? undefined : t.why,
      impact: st !== "ok" && save >= 300 ? `Kan spare ca. ${sec(save)}` : undefined,
    });
  }

  // Brugervenlighed fra Lighthouse
  const ux: { id: string; ok: string; bad: string; why: string; fix: string; group: Finding["group"] }[] = [
    { id: "color-contrast", ok: "Teksten er let at læse", bad: "Noget tekst er svær at læse", why: "Lys tekst på lys baggrund (eller mørk på mørk) er svær at læse, især i sollys på en mobil.", fix: "mobile", group: "mobile" },
    { id: "target-size", ok: "Knapper og links er nemme at ramme", bad: "Knapper og links er svære at ramme", why: "Små eller tætte knapper gør, at folk trykker forkert med fingeren.", fix: "mobile", group: "mobile" },
    { id: "tap-targets", ok: "Knapper og links er nemme at ramme", bad: "Knapper og links er svære at ramme", why: "Små eller tætte knapper gør, at folk trykker forkert med fingeren.", fix: "mobile", group: "mobile" },
    { id: "font-size", ok: "Teksten er stor nok på mobil", bad: "Teksten er for lille på mobil", why: "For lille tekst får folk til at zoome eller give op.", fix: "mobile", group: "mobile" },
    { id: "button-name", ok: "Alle knapper har et navn", bad: "Knapper uden navn", why: "Knapper uden tekst kan ikke læses op for svagtseende, og Google forstår dem ikke.", fix: "mobile", group: "mobile" },
    { id: "link-name", ok: "Alle links har en tekst", bad: "Links uden tekst", why: "Links uden tekst kan ikke læses op for svagtseende, og Google forstår dem ikke.", fix: "mobile", group: "mobile" },
    { id: "link-text", ok: "Linkteksterne er beskrivende", bad: "Linktekster som \"Læs mere\" og \"Klik her\"", why: "Google bruger linkteksten til at forstå, hvad siden bag linket handler om.", fix: "seo", group: "google" },
    { id: "crawlable-anchors", ok: "Google kan følge alle links", bad: "Google kan ikke følge alle links", why: "Links, Google ikke kan følge, betyder sider, der ikke bliver fundet.", fix: "seo", group: "google" },
    { id: "errors-in-console", ok: "Ingen tekniske fejl i baggrunden", bad: "Siden har tekniske fejl i baggrunden", why: "Fejl i koden kan betyde, at formularer, menuer eller måling ikke virker som de skal.", fix: "opdatering", group: "trust" },
  ];
  const seen = new Set<string>();
  for (const u of ux) {
    const au = a[u.id];
    if (!relevant(au) || seen.has(u.ok)) continue;
    seen.add(u.ok);
    const st: Status = (au.score ?? 1) >= 0.9 ? "ok" : u.id === "errors-in-console" || u.id === "link-text" ? "warn" : "bad";
    const n = au.details?.items?.length;
    out.push({
      id: u.id, group: u.group, status: st, fix: u.fix,
      title: st === "ok" ? u.ok : u.bad,
      info: st === "ok" ? "Ingen problemer fundet." : u.id === "errors-in-console" ? (n ? `Browseren melder ${n} ${n === 1 ? "fejl" : "fejl"}, når forsiden indlæses.` : "Browseren melder fejl, når forsiden indlæses.") : n ? `Vi fandt ${n} ${n === 1 ? "sted" : "steder"} på forsiden.` : "Google anbefaler at rette det.",
      why: st === "ok" ? undefined : u.why,
    });
  }

  // Rigtige besøgende (Chrome-data), hvis siden har trafik nok
  let field: ScanResult["field"];
  const le = psi.loadingExperience;
  const fLcp = le?.metrics?.LARGEST_CONTENTFUL_PAINT_MS?.percentile;
  if (le?.overall_category && fLcp) {
    const st: Status = le.overall_category === "FAST" ? "ok" : le.overall_category === "AVERAGE" ? "warn" : "bad";
    field = { status: st, text: `Googles data fra rigtige besøgende de sidste 28 dage: For 3 ud af 4 er indholdet vist inden for ${sec(fLcp)}` };
  }

  const screenshot = a["final-screenshot"]?.details?.data;
  const requestUrls = (a["network-requests"]?.details?.items ?? []).map((i) => i.url || "").filter(Boolean);
  const thirdParties = (a["third-party-summary"]?.details?.items ?? [])
    .map((i) => (typeof i.entity === "string" ? i.entity : i.entity?.text) || "")
    .filter(Boolean);

  const cat = lh.categories;
  const pct = (k: string) => Math.round((cat[k]?.score ?? 0) * 100);
  return {
    scores: { performance: pct("performance"), seo: pct("seo"), accessibility: pct("accessibility"), bestPractices: pct("best-practices") },
    findings: out,
    metrics,
    field,
    screenshot: screenshot?.startsWith("data:image/") ? screenshot : undefined,
    requestUrls,
    thirdParties,
  };
}

/* ----------------------------------------------------------------- HTML */

function detectCms(html: string) {
  const gen = html.match(/<meta[^>]+name=["']generator["'][^>]*content=["']([^"']+)["']/i)?.[1] ??
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]*name=["']generator["']/i)?.[1] ?? "";
  if (/wp-content|wp-includes/i.test(html) || /wordpress/i.test(gen)) {
    const v = gen.match(/WordPress\s+([\d.]+)/i)?.[1];
    const builder = /elementor/i.test(html) ? "Elementor" : /et_pb_|divi/i.test(html) ? "Divi" : /wpbakery|vc_row/i.test(html) ? "WPBakery" : "";
    return { name: `WordPress${v ? ` ${v}` : ""}${builder ? ` med ${builder}` : ""}`, wpVersion: v };
  }
  const list: [RegExp, string][] = [
    [/wixstatic\.com|wix\.com|_wixCssImports/i, "Wix"],
    [/cdn\.shopify\.com|Shopify\.theme/i, "Shopify"],
    [/squarespace/i, "Squarespace"],
    [/webflow/i, "Webflow"],
    [/framerusercontent|framer\.com/i, "Framer"],
    [/joomla/i, "Joomla"],
    [/drupal/i, "Drupal"],
    [/dandomain|smartweb/i, "DanDomain / SmartWeb"],
    [/one\.com|onecom/i, "One.com"],
    [/simply\.com|unoeuro/i, "Simply.com"],
    [/hs-scripts|hubspot/i, "HubSpot"],
    [/\/_next\/static/i, "Specialudviklet (Next.js)"],
    [/umbraco/i, "Umbraco"],
    [/ghost\.(io|org)|ghost-/i, "Ghost"],
    [/jimdo/i, "Jimdo"],
  ];
  for (const [re, name] of list) if (re.test(html) || re.test(gen)) return { name, wpVersion: undefined };
  return { name: gen ? decode(gen).slice(0, 40) : "", wpVersion: undefined };
}

const tracking: { name: string; re: RegExp }[] = [
  { name: "Google Analytics 4", re: /gtag\/js\?id=G-|google-analytics\.com\/g\/collect|["']G-[A-Z0-9]{6,}["']|analytics\.google\.com\/g\/collect/i },
  { name: "Google Tag Manager", re: /googletagmanager\.com\/gtm\.js|GTM-[A-Z0-9]{4,}/ },
  { name: "Meta Pixel", re: /connect\.facebook\.net\/[^"']*fbevents\.js|facebook\.com\/tr[?/]|fbq\(\s*["']init/i },
  { name: "Google Ads", re: /googleadservices\.com|["']AW-\d{6,}|googleads\.g\.doubleclick\.net\/pagead/i },
  { name: "LinkedIn Insight", re: /snap\.licdn\.com|px\.ads\.linkedin\.com/i },
  { name: "TikTok Pixel", re: /analytics\.tiktok\.com/i },
  { name: "Microsoft Clarity / Hotjar", re: /clarity\.ms|static\.hotjar\.com/i },
];
const consentRe = /cookiebot|cookieinformation|policy\.app\.cookieinformation|cookiehub|onetrust|cookielaw\.org|complianz|cmplz|cookieyes|cookie-law-info|borlabs|usercentrics|iubenda|termly|cookiefirst|didomi|consentmanager|cookie-notice|moove_gdpr|klaro|osano|cookieconsent|cookie-consent|gdpr-cookie|axeptio|consent\.trustarc|cookie_banner|cookiebanner/i;

async function fetchSmall(url: string) {
  try {
    const r = await safeFetch(url, 6000, 300_000);
    return r.status === 200 ? r.text : null;
  } catch {
    return null;
  }
}

export async function runHtml(url: string, extraSignals: () => Promise<{ requestUrls: string[]; thirdParties: string[] } | null>) {
  const page = await safeFetch(url);
  if (page.status >= 400) throw new Error(`Siden svarede ${page.status}`);
  const html = page.text;
  const finalUrl = page.finalUrl;
  const origin = new URL(finalUrl).origin;
  const https = finalUrl.startsWith("https://");

  const robots = await fetchSmall(`${origin}/robots.txt`);
  const sitemapInRobots = robots?.match(/^\s*sitemap:\s*(\S+)/im)?.[1];
  let sitemap = !!sitemapInRobots;
  if (!sitemap) {
    for (const p of ["/sitemap.xml", "/sitemap_index.xml", "/wp-sitemap.xml"]) {
      const t = await fetchSmall(`${origin}${p}`);
      if (t && /<(urlset|sitemapindex)/i.test(t)) {
        sitemap = true;
        break;
      }
    }
  }
  const robotsBlocksAll = !!robots && /user-agent:\s*\*\s*(?:\r?\n(?!\s*user-agent)[^\n]*)*?\r?\n\s*disallow:\s*\/\s*(\r?\n|$)/i.test(robots);

  const head = html.match(/<head[\s>][\s\S]*?<\/head>/i)?.[0] ?? html.slice(0, 200_000);
  const meta = (name: string) =>
    head.match(new RegExp(`<meta[^>]+(?:name|property)=["']${name}["'][^>]*content=["']([^"']*)["']`, "i"))?.[1] ??
    head.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:name|property)=["']${name}["']`, "i"))?.[1];

  const title = decode(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
  const desc = decode(meta("description") ?? "");
  const robotsMeta = `${meta("robots") ?? ""} ${page.headers.get("x-robots-tag") ?? ""}`;
  const noindex = /noindex/i.test(robotsMeta);
  const h1 = (html.match(/<h1[\s>]/gi) || []).length;
  const viewport = /<meta[^>]+name=["']viewport["']/i.test(head);
  const ogImage = !!meta("og:image");
  const ogTitle = !!meta("og:title");
  const favicon = /<link[^>]+rel=["'][^"']*(icon)[^"']*["']/i.test(head);
  const ld = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join(" ");
  const ldTypes = [...ld.matchAll(/"@type"\s*:\s*"([^"]+)"/g)].map((m) => m[1]);
  const businessType = ldTypes.find((t) => /LocalBusiness|Organization|Store|Dealer|Restaurant|Service|Contractor|Clinic|Dentist|Attorney|Shop|Hotel|Salon|Plumber|Electrician|Corporation/i.test(t));

  const body = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<noscript[\s\S]*?<\/noscript>/gi, " ");
  const text = decode(body.replace(/<[^>]+>/g, " "));
  const words = text.split(/\s+/).filter((w) => /[a-zæøå]{2,}/i.test(w)).length;

  const imgs = [...body.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const imgsNoAlt = imgs.filter((t) => !/\balt=["'][^"']+["']/i.test(t) && !/aria-hidden|role=["']presentation/i.test(t)).length;

  const tel = /href=["']tel:/i.test(html);
  const phoneInText = /(?:\+45[\s.]?)?\b\d{2}[\s.]?\d{2}[\s.]?\d{2}[\s.]?\d{2}\b/.test(text) && /tlf|telefon|ring|phone|kontakt/i.test(text);
  const mail = /href=["']mailto:/i.test(html) || /[a-z0-9._-]+@[a-z0-9-]+\.[a-z]{2,}/i.test(text);
  const form = /<form[\s>]/i.test(html) || /calendly|typeform|hubspot.*forms|formspree|wpforms|gravityforms|contact-form-7|wpcf7|elementor-form|jotform|fluentform|ninja-forms|forminator|tally\.so/i.test(html);
  const contactLink = /href=["'][^"']*(kontakt|contact)[^"']*["']/i.test(html);
  const mixed = https && /\b(?:src|data-src)=["']http:\/\//i.test(body);

  const years = [...text.matchAll(/(?:©|copyright|\(c\))\s*(?:\d{4}\s*[-–]\s*)?(\d{4})/gi)].map((m) => Number(m[1])).filter((y) => y > 1995 && y < 2100);
  const thisYear = new Date().getFullYear();
  const copyrightYear = years.length ? Math.max(...years) : undefined;

  const cms = detectCms(html);

  // Sporing: se både i HTML og i de filer, Google så siden hente (fanger også det, der indlæses via Tag Manager)
  const signals = await extraSignals();
  const haystack = `${html}\n${(signals?.requestUrls ?? []).join("\n")}\n${(signals?.thirdParties ?? []).join("\n")}`;
  const found = tracking.filter((t) => t.re.test(haystack)).map((t) => t.name);
  const uaOnly = !found.includes("Google Analytics 4") && /google-analytics\.com\/analytics\.js|["']UA-\d{4,}-\d+["']/i.test(haystack);
  if (!found.includes("Meta Pixel") && /Facebook/i.test((signals?.thirdParties ?? []).join(" ")) && /fbevents|facebook\.com\/tr/i.test(haystack)) found.push("Meta Pixel");
  const hasConsent = consentRe.test(haystack);
  const anyTracking = found.length > 0 || uaOnly;

  const f: Finding[] = [];
  const add = (x: Finding) => f.push(x);

  // Google
  add(noindex
    ? { id: "noindex", group: "google", status: "bad", fix: "seo", title: "Siden er skjult for Google", info: "Siden beder Google om ikke at vise den i søgeresultaterne (noindex).", why: "Så længe den står sådan, kan ingen finde siden på Google. Det er typisk en glemt indstilling fra udviklingen." }
    : { id: "noindex", group: "google", status: "ok", title: "Google må vise siden", info: "Siden er ikke skjult for søgemaskiner." });
  if (robotsBlocksAll)
    add({ id: "robots", group: "google", status: "bad", fix: "seo", title: "Robots.txt spærrer for Google", info: "Filen robots.txt forbyder søgemaskiner at læse hele siden.", why: "Google kan ikke læse siden, og den forsvinder gradvist fra søgeresultaterne." });
  add(!title
    ? { id: "title", group: "google", status: "bad", fix: "seo", title: "Siden mangler en titel", info: "Der er ingen titel, Google kan vise i søgeresultatet.", why: "Titlen er det første, folk ser på Google, og et af de vigtigste signaler for, hvad siden handler om." }
    : title.length < 20 || title.length > 65
      ? { id: "title", group: "google", status: "warn", fix: "seo", title: title.length < 20 ? "Sidetitlen er for kort" : "Sidetitlen bliver klippet på Google", info: `"${title.slice(0, 90)}" (${title.length} tegn, 30–60 er bedst)`, why: "En god titel siger både, hvad I laver, og hvor. Den skal kunne stå helt i søgeresultatet." }
      : { id: "title", group: "google", status: "ok", title: "Sidetitlen er god", info: `"${title}"` });
  add(!desc
    ? { id: "desc", group: "google", status: "bad", fix: "seo", title: "Siden mangler en beskrivelse til Google", info: "Google finder selv på en tekst under linket.", why: "Beskrivelsen er jeres lille annonce på Google. En god en får flere til at klikke." }
    : desc.length < 70 || desc.length > 165
      ? { id: "desc", group: "google", status: "warn", fix: "seo", title: desc.length < 70 ? "Beskrivelsen til Google er for kort" : "Beskrivelsen til Google bliver klippet", info: `${desc.length} tegn. 120–155 er bedst.`, why: "Beskrivelsen er jeres lille annonce på Google. En god en får flere til at klikke." }
      : { id: "desc", group: "google", status: "ok", title: "Beskrivelsen til Google er god", info: `${desc.length} tegn` });
  add(h1 === 1
    ? { id: "h1", group: "google", status: "ok", title: "Én tydelig hovedoverskrift", info: "Siden har én hovedoverskrift (H1)." }
    : { id: "h1", group: "google", status: "warn", fix: "seo", title: h1 === 0 ? "Siden mangler en hovedoverskrift" : `Siden har ${h1} hovedoverskrifter`, info: h1 === 0 ? "Vi fandt ingen H1." : "Der bør kun være én H1 pr. side.", why: "Hovedoverskriften fortæller Google og læseren, hvad siden handler om." });
  add(words < 250
    ? { id: "words", group: "google", status: "warn", fix: "seo", title: "Der er meget lidt tekst på forsiden", info: `Ca. ${words} ord. Google har brug for tekst for at forstå, hvad I tilbyder, og hvor.`, why: "Uden tekst om jeres ydelser og område har Google intet at matche med det, kunderne søger på." }
    : { id: "words", group: "google", status: "ok", title: "Der er tekst nok på forsiden", info: `Ca. ${words} ord.` });
  add(businessType
    ? { id: "schema", group: "google", status: "ok", title: "Google kender jeres firmaoplysninger", info: `Siden har strukturerede data (${businessType}).` }
    : { id: "schema", group: "google", status: "warn", fix: "seo", title: "Google kender ikke jeres firmaoplysninger", info: "Siden har ingen strukturerede data om firma, adresse og åbningstider.", why: "Med strukturerede data kan Google vise adresse, åbningstider og anmeldelser direkte i søgeresultatet." });
  add(sitemap
    ? { id: "sitemap", group: "google", status: "ok", title: "Siden har et sitemap", info: "Google kan nemt finde alle undersider." }
    : { id: "sitemap", group: "google", status: "warn", fix: "seo", title: "Siden har intet sitemap", info: "Vi fandt ikke en sitemap.xml.", why: "Et sitemap er en liste over alle sider, så Google hurtigt finder nye og ændrede sider." });
  if (imgs.length >= 3)
    add(imgsNoAlt / imgs.length > 0.25
      ? { id: "alt", group: "google", status: "warn", fix: "seo", title: "Billeder mangler beskrivelse", info: `${imgsNoAlt} af ${imgs.length} billeder har ingen alt-tekst.`, why: "Google kan ikke se billeder, kun læse beskrivelsen. Det koster synlighed på Google Billeder og for svagtseende." }
      : { id: "alt", group: "google", status: "ok", title: "Billederne har beskrivelser", info: `${imgs.length - imgsNoAlt} af ${imgs.length} billeder har alt-tekst.` });

  // Mobil
  add(viewport
    ? { id: "viewport", group: "mobile", status: "ok", title: "Siden er tilpasset mobil", info: "Siden er sat op til mobilskærme." }
    : { id: "viewport", group: "mobile", status: "bad", fix: "mobile", title: "Siden er ikke tilpasset mobil", info: "Siden vises som en formindsket computerside på mobil.", why: "De fleste besøg kommer fra mobil, og Google bedømmer siden ud fra mobilversionen." });

  // Kontakt
  add(tel
    ? { id: "tel", group: "contact", status: "ok", title: "Telefonnummeret kan trykkes på", info: "Mobilbrugere kan ringe med ét tryk." }
    : phoneInText
      ? { id: "tel", group: "contact", status: "bad", fix: "tel", title: "Telefonnummeret kan ikke trykkes på", info: "Nummeret står der, men er ikke et link.", why: "På mobil skal folk huske eller kopiere nummeret. Mange gider ikke." }
      : { id: "tel", group: "contact", status: "warn", fix: "tel", title: "Vi fandt intet telefonnummer på forsiden", info: "Hverken som tekst eller som link.", why: "Mange kunder vil hellere ringe end skrive. Et synligt nummer giver også tillid." });
  add(form
    ? { id: "form", group: "contact", status: "ok", title: "Der er en kontaktformular på forsiden", info: "Besøgende kan skrive til jer uden at forlade siden." }
    : contactLink
      ? { id: "form", group: "contact", status: "warn", fix: "form", title: "Kontaktformularen ligger på en anden side", info: "Forsiden linker til en kontaktside, men har ingen formular selv.", why: "Hvert ekstra klik koster henvendelser. En kort formular på forsiden fanger dem, der er klar nu." }
      : { id: "form", group: "contact", status: "bad", fix: "form", title: "Der er ingen kontaktformular", info: "Vi fandt hverken formular eller link til en kontaktside.", why: "Uden en nem måde at skrive på går de besøgende, der ikke vil ringe, videre." });
  add(mail
    ? { id: "mail", group: "contact", status: "ok", title: "Mailadressen er synlig", info: "Besøgende kan finde jeres mail." }
    : { id: "mail", group: "contact", status: "warn", fix: "form", title: "Vi fandt ingen mailadresse", info: "Hverken som tekst eller som link på forsiden.", why: "Nogle kunder vil hellere skrive en mail end udfylde en formular." });

  // Tillid
  add(https
    ? { id: "https", group: "trust", status: "ok", title: "Sikker forbindelse (HTTPS)", info: "Siden er krypteret." }
    : { id: "https", group: "trust", status: "bad", fix: "https", title: "Siden er ikke sikker", info: "Browseren viser \"Ikke sikker\" ved adressen.", why: "Folk stoler ikke på en side, der står som usikker, og Google placerer den lavere." });
  if (mixed)
    add({ id: "mixed", group: "trust", status: "warn", fix: "https", title: "Nogle filer hentes usikkert", info: "Siden henter billeder eller filer via http://.", why: "Det kan give advarsler i browseren, og filerne bliver måske slet ikke vist." });
  if (copyrightYear)
    add(copyrightYear < thisYear - 1
      ? { id: "year", group: "trust", status: "warn", fix: "opdatering", title: "Siden ser ikke opdateret ud", info: `Bunden af siden siger © ${copyrightYear}.`, why: "Et gammelt årstal får besøgende til at tvivle på, om firmaet stadig er aktivt." }
      : { id: "year", group: "trust", status: "ok", title: "Siden ser opdateret ud", info: `Bunden af siden siger © ${copyrightYear}.` });
  if (cms.wpVersion) {
    const [maj, min] = cms.wpVersion.split(".").map(Number);
    const old = maj < 6 || (maj === 6 && (min ?? 0) < 4);
    add(old
      ? { id: "wp", group: "trust", status: maj < 6 ? "bad" : "warn", fix: "opdatering", title: "WordPress er ikke opdateret", info: `Siden kører WordPress ${cms.wpVersion}.`, why: "Gamle versioner har kendte sikkerhedshuller, som hackere leder efter." }
      : { id: "wp", group: "trust", status: "ok", title: "WordPress er nyere", info: `Siden kører WordPress ${cms.wpVersion}.` });
  }
  if (anyTracking)
    add(hasConsent
      ? { id: "consent", group: "trust", status: "ok", title: "Der er et cookiebanner", info: "Siden spørger om samtykke til cookies." }
      : { id: "consent", group: "trust", status: "bad", fix: "cookie", title: "Vi fandt intet cookiebanner", info: "Siden bruger sporing, men vi kunne ikke se et cookiebanner.", why: "Sporing kræver samtykke efter dansk lov. Uden banner risikerer man påbud, og Google og Meta får dårligere data." });
  add(favicon
    ? { id: "favicon", group: "trust", status: "ok", title: "Siden har et ikon i fanen", info: "Jeres logo vises i browserfanen og på Google." }
    : { id: "favicon", group: "trust", status: "warn", fix: "opdatering", title: "Siden mangler et ikon i fanen", info: "Der er intet favicon.", why: "Google viser ikonet ved jeres søgeresultat. Uden det ser siden uprofessionel ud." });

  // Måling og markedsføring
  const ga = found.includes("Google Analytics 4") || found.includes("Google Tag Manager");
  add(uaOnly
    ? { id: "ga", group: "marketing", status: "bad", fix: "maaling", title: "Gammel Google Analytics, der er lukket", info: "Siden bruger Universal Analytics, som Google stoppede i juli 2023.", why: "Der bliver ikke målt noget. I kan ikke se, hvor mange besøgende I har, eller hvor de kommer fra." }
    : ga
      ? { id: "ga", group: "marketing", status: "ok", title: "Besøg bliver målt", info: found.filter((x) => x.startsWith("Google")).join(" og ") + " er sat op." }
      : { id: "ga", group: "marketing", status: "bad", fix: "maaling", title: "Besøg bliver ikke målt", info: "Vi fandt hverken Google Analytics eller Tag Manager.", why: "Uden måling kan I ikke se, hvor mange besøgende I har, hvor de kommer fra, eller hvad der giver kunder." });
  const adTags = found.filter((x) => ["Meta Pixel", "Google Ads", "LinkedIn Insight", "TikTok Pixel"].includes(x));
  add(adTags.length
    ? { id: "ads", group: "marketing", status: "ok", title: "Annoncer kan måles", info: `${adTags.join(", ")} er sat op.` }
    : { id: "ads", group: "marketing", status: "warn", fix: "maaling", title: "Annoncer kan ikke måles", info: "Vi fandt hverken Meta Pixel eller Google Ads-sporing.", why: "Uden sporing kan Facebook og Google ikke se, hvem der bliver kunder, og annoncerne bliver dyrere og dårligere ramt." });
  add(ogImage && ogTitle
    ? { id: "og", group: "marketing", status: "ok", title: "Siden ser godt ud, når den deles", info: "Der er billede og titel til Facebook, LinkedIn og beskeder." }
    : { id: "og", group: "marketing", status: "warn", fix: "seo", title: "Siden ser kedelig ud, når den deles", info: ogImage ? "Der mangler en titel til deling." : "Der er intet billede til deling på Facebook, LinkedIn og i beskeder.", why: "Når nogen deler eller anbefaler jeres side, vises den uden billede og får færre klik." });

  return { findings: f, cms: cms.name, tracking: uaOnly ? [...found, "Universal Analytics (lukket)"] : found, finalUrl };
}

/* --------------------------------------------------------------- samlet */

export function overallScore(scores: ScanResult["scores"], findings: Finding[]) {
  const pts = findings.length ? findings.reduce((s, x) => s + (x.status === "ok" ? 1 : x.status === "warn" ? 0.5 : 0), 0) / findings.length : 0.5;
  if (!scores) return Math.round(pts * 100);
  return Math.round(0.35 * scores.performance + 0.15 * scores.seo + 0.1 * scores.accessibility + 0.05 * scores.bestPractices + 0.35 * pts * 100);
}

export { psiFindings };
