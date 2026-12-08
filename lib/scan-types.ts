/** Typer for scannerens resultat – deles mellem server og browser */

export type Status = "ok" | "warn" | "bad";

export type GroupId = "speed" | "google" | "mobile" | "contact" | "trust" | "marketing";

export const groups: { id: GroupId; title: string; lead: string }[] = [
  { id: "speed", title: "Hastighed", lead: "Hvor hurtigt siden vises og reagerer på en almindelig mobil." },
  { id: "google", title: "Synlighed på Google", lead: "Om Google kan finde, forstå og vise din side pænt." },
  { id: "mobile", title: "Mobil og brugervenlighed", lead: "Om siden er nem at læse og trykke på." },
  { id: "contact", title: "Kontakt og salg", lead: "Om det er let for besøgende at blive til kunder." },
  { id: "trust", title: "Tillid og sikkerhed", lead: "Om siden virker opdateret, sikker og lovlig." },
  { id: "marketing", title: "Måling og markedsføring", lead: "Om du kan se, hvad der virker, og annoncere effektivt." },
];

export type Finding = {
  id: string;
  group: GroupId;
  status: Status;
  title: string;
  /** Kort fakta-linje: hvad vi fandt */
  info: string;
  /** Hvorfor det betyder noget – kun på fund, der ikke er i orden */
  why?: string;
  /** Fx "Kan spare ca. 4,2 sek." */
  impact?: string;
  /** Hvilken rettelse i formularen fundet hører til */
  fix?: string;
};

export type Metric = { id: string; label: string; value: string; status: Status };

export type ScanResult = {
  url: string;
  scores: { performance: number; seo: number; accessibility: number; bestPractices: number } | null;
  /** Samlet karakter 0–100 */
  overall: number;
  metrics: Metric[];
  /** Rigtige besøgendes oplevelse fra Googles Chrome-data, hvis siden har nok trafik */
  field?: { status: Status; text: string };
  /** Mobilbillede af siden som data-URL */
  screenshot?: string;
  /** Fx "WordPress 6.2" */
  cms?: string;
  /** Måleværktøjer, vi fandt, fx ["Google Analytics 4", "Meta Pixel"] */
  tracking: string[];
  findings: Finding[];
  /** Tidspunkt for scanningen (ms) */
  at: number;
  /** Serverens signatur, så den fulde rapport kun kan sendes med et ægte resultat */
  sig?: string;
  psiError?: string;
  /** Googles egen fejlbesked – vises ikke på siden, men kan ses i browserens netværksfane */
  psiDetail?: string;
};
