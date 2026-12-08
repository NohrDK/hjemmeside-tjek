import { JWT } from "google-auth-library";

/**
 * Tilføjer en række i et Google Sheet via en servicekonto.
 * Kræver GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY og GOOGLE_SHEET_ID.
 * Arket skal deles med servicekontoens mail som "Redaktør".
 */
export function sheetsConfigured() {
  return Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_PRIVATE_KEY && process.env.GOOGLE_SHEET_ID);
}

export async function appendRow(values: (string | number)[], tab = process.env.GOOGLE_SHEET_TAB || "Leads") {
  const auth = new JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: process.env.GOOGLE_PRIVATE_KEY!.replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  const { token } = await auth.getAccessToken();
  const id = process.env.GOOGLE_SHEET_ID!;
  const range = encodeURIComponent(`${tab}!A1`);
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ values: [values] }),
    }
  );
  if (!res.ok) throw new Error(`Sheets ${res.status}: ${await res.text()}`);
}

/** Kolonnerækkefølge. Læg disse som overskrifter i række 1 i arket (fanen i GOOGLE_SHEET_TAB). */
export const SHEET_COLUMNS = [
  "Tidspunkt", "Platform", "Variant", "Hjemmeside", "Navn", "Telefon", "Mail",
  "Vej", "Rettelser", "Serviceaftale", "Funktioner", "Størrelse", "Indhold klar", "Tidsplan", "Kundekilder", "Marketingpotentiale",
  "Tjekket side", "Hastighed på mobil", "Google (SEO)", "Tilgængelighed", "Teknik", "Fundne problemer",
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid",
  "Landingsside", "Henviser", "Status", "Møde booket", "Kunde", "Marketing-samtykke",
];
