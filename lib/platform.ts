import type { Step } from "./form-schema";

/**
 * Alt, der er specifikt for Hjemmeside-tjekket, ligger her.
 * Samme opbygning som Marketingtjekket, så formularmotor, mails og sporing kan genbruges.
 */

const responseTime = "2 hverdage";

const company = {
  name: "Nohr Marketing ApS",
  shortName: "Nohr Marketing",
  cvr: "46405722",
  street: "Ved Lunden 4",
  zip: "8230",
  city: "Åbyhøj",
  email: "nohroliver@olivernohr.com",
  phone: "29 89 02 00",
};

const sources: Step = {
  id: "sources",
  type: "multi",
  title: "Hvor kommer jeres kunder fra i dag?",
  hint: "Vælg alle, der passer.",
  options: [
    { value: "google", label: "Google" },
    { value: "meta", label: "Facebook og Instagram" },
    { value: "egne_annoncer", label: "Annoncer, vi selv kører" },
    { value: "anbefalinger", label: "Anbefalinger" },
    { value: "ved_ikke", label: "Ved ikke helt" },
  ],
};

const contactFields = (websiteRequired: boolean) => [
  {
    id: "website" as const,
    label: websiteRequired ? "Hjemmeside" : "Nuværende hjemmeside (hvis I har en)",
    type: "url" as const,
    autoComplete: "url",
    placeholder: "dinvirksomhed.dk",
    required: websiteRequired,
    error: websiteRequired ? "Skriv adressen på hjemmesiden, fx dinvirksomhed.dk" : "Skriv adressen, fx dinvirksomhed.dk – eller lad feltet stå tomt.",
  },
  { id: "name" as const, label: "Dit navn", type: "text" as const, autoComplete: "name", required: true, error: "Skriv dit navn" },
  { id: "phone" as const, label: "Telefon", type: "tel" as const, autoComplete: "tel", required: true, error: "Skriv et telefonnummer på mindst 8 cifre" },
  { id: "email" as const, label: "Mail", type: "email" as const, autoComplete: "email", required: true, error: "Skriv en gyldig mailadresse" },
];

/** Valgmulighederne i "Hvad vil du have rettet?" – id'erne matcher scannerens tjek, så de kan forvælges */
export const fixOptions = [
  { value: "speed", label: "Hastighed på mobil" },
  { value: "seo", label: "Synlighed på Google" },
  { value: "mobile", label: "Visning og brugervenlighed på mobil" },
  { value: "tel", label: "Telefonnummer, der kan trykkes på" },
  { value: "form", label: "Kontaktformular og kontaktoplysninger" },
  { value: "maaling", label: "Måling af besøg og annoncer" },
  { value: "cookie", label: "Cookiebanner, der overholder reglerne" },
  { value: "opdatering", label: "Opdatering af system og plugins" },
  { value: "https", label: "Sikker forbindelse (HTTPS)" },
  { value: "forslag", label: "Ved ikke – giv mig et forslag" },
];

const fixForm: Step[] = [
  {
    id: "fixes",
    type: "multi",
    title: "Hvad vil du have rettet?",
    hint: "Har du tjekket din side, har vi sat flueben ved det, tjekket fandt. Fravælg det, du ikke vil have med.",
    options: fixOptions,
  },
  {
    id: "service",
    type: "single",
    title: "Skal vi også stå for hosting og opdateringer?",
    hint: "Med en serviceaftale får du hver måned en rapport om hastighed, besøg og henvendelser.",
    options: [
      { value: "ja", label: "Ja, gerne" },
      { value: "maaske", label: "Måske – fortæl mig mere" },
      { value: "nej", label: "Nej tak" },
    ],
  },
  sources,
  {
    id: "contact",
    type: "contact",
    title: "Hvor skal vi sende prisen?",
    submitLabel: "Få fast pris på rettelserne",
    senderNote: `${company.shortName} laver prisen og ringer kort for at gennemgå den med dig.`,
    consentText: "I må ringe til mig om prisen og sende den på mail.",
    fields: contactFields(true),
  },
];

const newForm: Step[] = [
  {
    id: "features",
    type: "multi",
    title: "Hvad skal den nye hjemmeside kunne?",
    hint: "Vælg alle, der passer.",
    options: [
      { value: "ydelser", label: "Vise vores ydelser" },
      { value: "henvendelser", label: "Tage imod henvendelser" },
      { value: "booking", label: "Booking af tider" },
      { value: "webshop", label: "Webshop" },
      { value: "blog", label: "Blog eller nyheder" },
    ],
  },
  {
    id: "size",
    type: "single",
    title: "Hvor mange sider cirka?",
    options: [
      { value: "1-5", label: "1–5 sider" },
      { value: "6-20", label: "6–20 sider" },
      { value: "20+", label: "Over 20 sider" },
      { value: "ved_ikke", label: "Ved ikke" },
    ],
  },
  {
    id: "content",
    type: "single",
    title: "Har I tekster, billeder og logo klar?",
    options: [
      { value: "ja", label: "Ja, det meste" },
      { value: "delvist", label: "Delvist" },
      { value: "nej", label: "Nej, vi skal have hjælp" },
    ],
  },
  {
    id: "timing",
    type: "single",
    title: "Hvornår skal den være klar?",
    options: [
      { value: "hurtigt", label: "Hurtigst muligt" },
      { value: "1-3", label: "Inden for 1–3 måneder" },
      { value: "senere", label: "Senere" },
      { value: "ved_ikke", label: "Ved ikke" },
    ],
  },
  sources,
  {
    id: "contact",
    type: "contact",
    title: "Hvor skal vi sende prisoverslaget?",
    submitLabel: "Få pris på ny hjemmeside",
    senderNote: `${company.shortName} laver prisoverslaget og ringer kort for at gennemgå det med dig.`,
    consentText: "I må ringe til mig om prisoverslaget og sende det på mail.",
    fields: contactFields(false),
  },
];

/** Kun kontaktoplysninger – låser den fulde rapport op og sender den på mail */
const reportForm: Step[] = [
  {
    id: "contact",
    type: "contact",
    title: "Få hele rapporten på mail",
    submitLabel: "Send mig hele rapporten",
    senderNote: `${company.shortName} sender rapporten og ringer måske kort for at høre, om du har spørgsmål til den.`,
    consentText: "I må sende rapporten på mail og ringe til mig om den.",
    fields: contactFields(true),
  },
];

/** Vejene gennem siden. Rækkefølgen her bestemmer kolonnerne i arket. */
export const flows = {
  fix: { key: "fix", label: "Ret min hjemmeside", steps: fixForm },
  ny: { key: "ny", label: "Ny hjemmeside", steps: newForm },
  rapport: { key: "rapport", label: "Fuld rapport", steps: reportForm },
} as const;
export type FlowKey = keyof typeof flows;

/** Alle spørgsmåls-id'er på tværs af vejene, i fast rækkefølge til arket */
export const answerColumns = [
  { id: "fixes", label: "Rettelser" },
  { id: "service", label: "Serviceaftale" },
  { id: "features", label: "Funktioner" },
  { id: "size", label: "Størrelse" },
  { id: "content", label: "Indhold klar" },
  { id: "timing", label: "Tidsplan" },
  { id: "sources", label: "Kundekilder" },
];

/** Hvor stort er potentialet for mersalg af marketing ud fra svarene? */
export function marketingPotential(answers: Record<string, string | string[] | undefined>) {
  const src = (answers.sources as string[] | undefined) ?? [];
  if (!src.length) return "Ukendt";
  if (src.includes("ved_ikke") || src.includes("egne_annoncer")) return "Højt";
  if (src.length === 1 && src[0] === "anbefalinger") return "Højt – markedsfører sig ikke i dag";
  return "Middel";
}

export const headlines = {
  default: {
    title: "Hvordan klarer din hjemmeside sig?",
    lead: "Få et gratis tjek af hastighed, mobil og Google på 30 sekunder og en fast pris på at få det rettet.",
  },
} as const;

export type HeadlineKey = keyof typeof headlines;

export const platform = {
  key: "hjemmesidetjek",
  name: "Hjemmeside-tjekket",
  wordmark: "hjemmeside-tjekket",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://www.hjemmeside-tjekket.dk").replace(/\/$/, ""),
  title: "Gratis tjek af din hjemmeside",
  description:
    "Tjek din hjemmesides hastighed, mobilvisning og synlighed på Google gratis på 30 sekunder, og få et prisoverslag på ny hjemmeside, optimering eller hosting.",
  /** Farver – resten af designsystemet deles med Marketingtjekket */
  colors: { primary: "#1D3F72", primaryDeep: "#132C52", tint: "#EEF2F8" },
  company,
  responseTime,
  /** Meta-datasæt for hjemmeside-tjekket.dk. Tom = ingen pixel, før der er oprettet et datasæt. */
  metaPixelId: process.env.NEXT_PUBLIC_META_PIXEL_ID || "1184252980792517",
  bookingUrl: process.env.NEXT_PUBLIC_BOOKING_URL || "https://calendly.com/olivernohr/marketing-tjek",
  sender: `Hjemmeside-tjekket er udviklet og drevet af ${company.shortName}.`,
  /** Mailemne og overskrifter brugt i lead-mails og tak-side */
  leadNoun: "hjemmesidetjek",
  thanksTitle: "Tak! Vi går i gang med dit prisoverslag.",

  trust: ["Gratis", "Svar på 30 sekunder", "Fast pris uden binding", `Opkald inden for ${responseTime}`],

  process: [
    { title: "Tjek din hjemmeside", text: "Skriv adressen. På cirka 30 sekunder får du en score for hastighed, mobil, Google og teknik." },
    { title: "Vælg, hvad der skal rettes", text: "Vi har sat flueben ved det, tjekket fandt. Du vælger selv, hvad der skal med. Skal du hellere have en ny side, kan du også få pris på det." },
    { title: "Få en fast pris", text: `Inden for ${responseTime} får du prisen på mail, og vi ringer kort og gennemgår den med dig. Helt uforpligtende.` },
  ],

  areas: [
    { title: "Hastighed på mobil", text: "Hvor hurtigt siden åbner på en telefon. Langsomme sider mister besøgende, før de når at læse noget." },
    { title: "Synlighed på Google", text: "Titler, beskrivelser og opbygning, som gør det lettere for Google at forstå og vise din side." },
    { title: "Kontaktmuligheder", text: "Kan man trykke på dit telefonnummer, og er der en formular, der er let at finde?" },
    { title: "Teknik og sikkerhed", text: "HTTPS, fejl i koden og forældede elementer, som kan give problemer." },
  ],

  services: [
    { title: "Ny hjemmeside", text: "Fra en enkel side med få undersider til en større løsning eller webshop." },
    { title: "Forbedring af din nuværende", text: "Hurtigere, bedre på mobil og lettere at kontakte dig fra – uden at starte forfra." },
    { title: "Hosting og drift", text: "Hurtig, sikker hosting med backup og opdateringer, så du ikke skal tænke på det." },
    { title: "Service- og supportaftale", text: "Fast hjælp til ændringer, nyt indhold og spørgsmål, når du har brug for det." },
  ],

  notDoing: [
    "Vi indhenter ikke tilbud fra andre bureauer. Prisoverslaget kommer fra os.",
    "Vi giver ikke dine oplysninger videre til andre virksomheder.",
    "Vi beder ikke om adgang til din hjemmeside for at lave tjekket.",
    "Vi presser ikke på. Prisoverslaget er uforpligtende.",
  ],

  cases: [] as { client: string; result: string; text: string }[],

  faq: [
    { q: "Er tjekket virkelig gratis?", a: "Ja. Både scoren og prisoverslaget er gratis, og du forpligter dig ikke til noget." },
    { q: "Hvordan virker tjekket?", a: "Vi bruger Googles egne målinger af hastighed, SEO, tilgængelighed og teknik og kigger desuden selv på siden, fx om telefonnummeret kan trykkes på. Scoren er den samme, som Google måler." },
    { q: "Hvem giver prisoverslaget?", a: `${company.name}, CVR ${company.cvr}, ${company.street}, ${company.zip} ${company.city}. Vi laver selv hjemmesider, optimering, hosting og serviceaftaler, og det er os, der giver prisen. Vi sammenligner ikke tilbud fra andre.` },
    { q: "Hvad hvis jeg ikke har en hjemmeside endnu?", a: "Så klikker du på \"Få pris på en ny hjemmeside\" og svarer på et par spørgsmål. Du får et prisoverslag på en ny side." },
    { q: "Hvad koster det at få rettet fejlene?", a: "Det afhænger af, hvad der skal laves og hvordan siden er bygget. Du får en fast pris, før vi går i gang, så der kommer ingen overraskelser." },
    { q: "Hvorfor er min score lav?", a: "Googles mobilmåling er streng og måler på en langsom telefon. Selv gode sider kan ligge under 70. Det vigtigste er, hvad der trækker ned, og det gennemgår vi i prisoverslaget." },
    { q: "Hvornår hører jeg fra jer?", a: `Inden for ${responseTime}. Vi ringer fra ${company.phone}. Du kan også selv booke et tidspunkt, når du har sendt formularen.` },
    { q: "Hvordan tjener I penge på tjenesten?", a: `Tjekket er gratis, fordi nogle bagefter vælger at få ${company.shortName} til at lave arbejdet. Det er ikke en betingelse.` },
  ],

  /** Standardvejen bruges af /tjek og som udgangspunkt */
  form: fixForm,
};

export type Platform = typeof platform;
