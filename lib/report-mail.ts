import { groups, type Finding, type ScanResult, type Status } from "./scan-types";

type Report = Omit<ScanResult, "screenshot" | "psiDetail" | "sig">;

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const color: Record<Status, { dot: string; bg: string; border: string; label: string }> = {
  bad: { dot: "#c0392b", bg: "#fdf4f1", border: "#e7b9ad", label: "Bør rettes" },
  warn: { dot: "#c27a00", bg: "#fdf8ee", border: "#ecd3a3", label: "Kan forbedres" },
  ok: { dot: "#1d8a4f", bg: "#ffffff", border: "#e3e9e6", label: "I orden" },
};
const mark: Record<Status, string> = { bad: "✕", warn: "!", ok: "✓" };

const font = "font-family:Arial,Helvetica,sans-serif";

function findingHtml(f: Finding) {
  const c = color[f.status];
  const full = f.status !== "ok";
  return `<tr><td style="padding:0 0 8px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.bg};border:1px solid ${c.border};border-radius:10px">
    <tr>
      <td width="34" valign="top" style="padding:12px 0 12px 12px">
        <div style="width:22px;height:22px;border-radius:11px;background:${c.dot};color:#fff;${font};font-size:13px;font-weight:bold;line-height:22px;text-align:center">${mark[f.status]}</div>
      </td>
      <td style="padding:11px 14px 11px 8px;${font}">
        <div style="font-size:15px;font-weight:bold;color:#142326">${esc(f.title)}</div>
        <div style="font-size:13px;color:#566866;margin-top:2px">${esc(f.info)}</div>
        ${full && f.why ? `<div style="font-size:13px;color:#142326;margin-top:6px">${esc(f.why)}</div>` : ""}
        ${f.impact ? `<div style="display:inline-block;margin-top:8px;padding:2px 10px;border-radius:999px;background:#1d3f72;color:#fff;font-size:12px;font-weight:bold">${esc(f.impact)}</div>` : ""}
      </td>
    </tr>
  </table>
</td></tr>`;
}

export function reportMail(r: Report, opts: { first: string; siteUrl: string; bookingUrl?: string; phone: string; footer: string }) {
  const host = r.url.replace(/^https?:\/\//, "");
  const bad = r.findings.filter((f) => f.status === "bad").length;
  const warn = r.findings.filter((f) => f.status === "warn").length;
  const overallColor = r.overall >= 80 ? "#1d8a4f" : r.overall >= 50 ? "#c27a00" : "#c0392b";
  const ctaUrl = `${opts.siteUrl}/?utm_source=rapport&utm_medium=email&utm_campaign=fuld_rapport#prisoverslag`;

  const scores = r.scores
    ? [
        ["Hastighed på mobil", r.scores.performance],
        ["Google (SEO)", r.scores.seo],
        ["Tilgængelighed", r.scores.accessibility],
        ["Teknik", r.scores.bestPractices],
      ]
        .map(
          ([l, v]) =>
            `<td align="center" style="padding:8px 4px;${font}"><div style="font-size:24px;font-weight:bold;color:${Number(v) >= 90 ? "#1d8a4f" : Number(v) >= 50 ? "#c27a00" : "#c0392b"}">${v}</div><div style="font-size:12px;color:#566866">${l}</div></td>`
        )
        .join("")
    : "";

  const metrics = r.metrics.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 0">${r.metrics
        .map(
          (m) =>
            `<tr><td style="${font};font-size:13px;color:#566866;padding:5px 0;border-bottom:1px solid #e3e9e6">${esc(m.label)}</td><td align="right" style="${font};font-size:13px;font-weight:bold;color:${color[m.status].dot};padding:5px 0;border-bottom:1px solid #e3e9e6">${esc(m.value)}</td></tr>`
        )
        .join("")}</table>`
    : "";

  const sections = groups
    .map((g) => {
      const list = r.findings.filter((f) => f.group === g.id);
      if (!list.length) return "";
      const problems = list.filter((f) => f.status !== "ok");
      const fine = list.filter((f) => f.status === "ok");
      return `<tr><td style="padding:28px 0 4px;${font}">
  <div style="font-size:20px;font-weight:bold;color:#142326">${esc(g.title)}</div>
  <div style="font-size:13px;color:#566866;margin:2px 0 12px">${esc(g.lead)}</div>
</td></tr>
${problems.map(findingHtml).join("")}
${fine.length ? `<tr><td style="${font};font-size:13px;color:#566866;padding:4px 0 0">I orden: ${fine.map((f) => esc(f.title)).join(", ")}.</td></tr>` : ""}`;
    })
    .join("");

  const html = `<!doctype html><html lang="da"><body style="margin:0;padding:0;background:#eef2f8">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f8"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px">
<tr><td style="padding:28px 28px 8px;${font}">
  <div style="font-size:13px;color:#566866">Hjemmeside-tjekket</div>
  <div style="font-size:24px;font-weight:bold;color:#142326;margin-top:4px">Rapport for ${esc(host)}</div>
  <p style="font-size:15px;color:#142326;margin:14px 0 0">Hej ${esc(opts.first)}. Her er hele rapporten fra tjekket af din hjemmeside.</p>
</td></tr>
<tr><td style="padding:16px 28px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef2f8;border-left:6px solid ${overallColor};border-radius:10px">
    <tr><td style="padding:14px 16px;${font}">
      <span style="font-size:36px;font-weight:bold;color:#142326">${r.overall}</span><span style="font-size:14px;color:#566866;font-weight:bold">/100</span>
      <div style="font-size:14px;color:#142326;font-weight:bold;margin-top:2px">Samlet karakter</div>
      <div style="font-size:13px;color:#566866">Vi tjekkede ${r.findings.length} ting. ${bad} bør rettes, og ${warn} kan forbedres.</div>
    </td></tr>
  </table>
</td></tr>
${scores ? `<tr><td style="padding:12px 24px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${scores}</tr></table></td></tr>` : ""}
<tr><td style="padding:8px 28px 0">
  ${metrics}
  ${r.field ? `<p style="${font};font-size:13px;color:#142326;background:#eef2f8;border-radius:8px;padding:10px 12px;margin:12px 0 0">${esc(r.field.text)}</p>` : ""}
  <p style="${font};font-size:13px;color:#566866;margin:12px 0 0">Bygget med: <strong style="color:#142326">${esc(r.cms || "ukendt")}</strong><br>Måling: <strong style="color:#142326">${esc(r.tracking.join(", ") || "ingen fundet")}</strong></p>
</td></tr>
<tr><td style="padding:0 28px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${sections}</table>
</td></tr>
<tr><td style="padding:28px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#1d3f72;border-radius:14px">
    <tr><td style="padding:22px;${font}">
      <div style="font-size:19px;font-weight:bold;color:#ffffff">${bad + warn > 0 ? `Vi retter de ${bad + warn} ting til en fast pris` : "Hold siden i god form"}</div>
      <div style="font-size:14px;color:#d6e0ef;margin:6px 0 16px">${bad + warn > 0 ? "Vælg, hvad der skal med, så får du en fast pris inden for 2 hverdage. Den ændrer sig ikke undervejs." : "Med en serviceaftale holder vi siden opdateret og sender dig en rapport hver måned."}</div>
      <a href="${ctaUrl}" style="display:inline-block;background:#f5d547;color:#142326;font-weight:bold;font-size:15px;text-decoration:none;padding:12px 20px;border-radius:10px">Få fast pris på at rette det</a>
      ${opts.bookingUrl ? `<div style="font-size:13px;color:#d6e0ef;margin-top:14px">Vil du hellere tale om det? <a href="${opts.bookingUrl}" style="color:#ffffff">Book et kort opkald</a> eller ring på ${esc(opts.phone)}.</div>` : ""}
    </td></tr>
  </table>
</td></tr>
<tr><td style="padding:0 28px 28px;${font};font-size:12px;color:#566866">
  Målingerne er lavet med Googles PageSpeed Insights på en simuleret mobil${r.at ? ` den ${new Date(r.at).toLocaleDateString("da-DK", { timeZone: "Europe/Copenhagen" })}` : ""}. Tallene kan svinge lidt fra måling til måling. Vi har kun tjekket forsiden.<br><br>${esc(opts.footer)}
</td></tr>
</table>
</td></tr></table></body></html>`;

  const text = [
    `Hej ${opts.first}`,
    "",
    `Her er hele rapporten for ${host}.`,
    `Samlet karakter: ${r.overall}/100. ${bad} bør rettes, ${warn} kan forbedres.`,
    r.scores ? `Hastighed ${r.scores.performance}, Google ${r.scores.seo}, Tilgængelighed ${r.scores.accessibility}, Teknik ${r.scores.bestPractices}.` : "",
    "",
    ...groups.flatMap((g) => {
      const list = r.findings.filter((f) => f.group === g.id);
      if (!list.length) return [];
      return [
        g.title.toUpperCase(),
        ...list.map((f) => `[${color[f.status].label}] ${f.title} – ${f.info}${f.status !== "ok" && f.why ? ` ${f.why}` : ""}${f.impact ? ` (${f.impact})` : ""}`),
        "",
      ];
    }),
    `Få fast pris på at rette det: ${ctaUrl}`,
    opts.bookingUrl ? `Book et kort opkald: ${opts.bookingUrl}` : "",
    "",
    opts.footer,
  ].join("\n");

  return { html, text, subject: `Din rapport: ${host} fik ${r.overall}/100` };
}
