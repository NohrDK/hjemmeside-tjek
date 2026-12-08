import type { Step } from "./form-schema";

/**
 * Alt, der er specifikt for Hjemmeside-tjek, ligger her.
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

const form: Step[] = [
  {
    id: "need",
    type: "single",
    title: "Hvad har du brug for?",
    options: [
      { value: "ny", label: "En ny hjemmeside" },
      { value: "forbedring", label: "Forbedring af min nuværende" },
      { value: "hosting", label: "Hosting og drift" },
      { value: "service", label: "En service- og supportaftale" },
      { value: "ved_ikke", label: "Ved ikke endnu" },
    ],
  },
  {
    id: "size",
    type: "single",
    title: "Hvor stor er hjemmesiden?",
    hint: "Den nuværende eller den, du skal have.",
    skipIf: { step: "need", in: ["hosting"] },
    options: [
      { value: "1-5", label: "1–5 sider" },
      { value: "6-20", label: "6–20 sider" },
      { value: "20+", label: "Over 20 sider" },
      { value: "webshop", label: "Webshop" },
      { value: "ved_ikke", label: "Ved ikke" },
    ],
  },
  {
    id: "timing",
    type: "single",
    title: "Hvornår skal det være klar?",
    options: [
      { value: "hurtigt", label: "Hurtigst muligt" },
      { value: "1-3", label: "Inden for 1–3 måneder" },
      { value: "senere", label: "Senere" },
      { value: "ved_ikke", label: "Ved ikke" },
    ],
  },
  {
    id: "budget",
    type: "single",
    title: "Har du et budget i tankerne?",
    hint: "Et cirka-tal er fint. Det hjælper os med at foreslå det rigtige.",
    options: [
      { value: "u10", label: "Under 10.000 kr." },
      { value: "10-25", label: "10.000–25.000 kr." },
      { value: "25-50", label: "25.000–50.000 kr." },
      { value: "o50", label: "Over 50.000 kr." },
      { value: "ved_ikke", label: "Ved ikke" },
    ],
  },
  {
    id: "contact",
    type: "contact",
    title: "Hvor skal vi sende prisoverslaget?",
    submitLabel: "Få mit gratis prisoverslag",
    senderNote: `${company.shortName} laver prisoverslaget og ringer kort for at gennemgå det med dig.`,
    consentText: "I må ringe til mig om prisoverslaget og sende det på mail.",
    fields: [
      { id: "website", label: "Nuværende hjemmeside (hvis du har en)", type: "url", autoComplete: "url", placeholder: "dinvirksomhed.dk", required: false, error: "Skriv adressen på hjemmesiden, fx dinvirksomhed.dk – eller lad feltet stå tomt." },
      { id: "name", label: "Dit navn", type: "text", autoComplete: "name", required: true, error: "Skriv dit navn" },
      { id: "phone", label: "Telefon", type: "tel", autoComplete: "tel", required: true, error: "Skriv et telefonnummer på mindst 8 cifre" },
      { id: "email", label: "Mail", type: "email", autoComplete: "email", required: true, error: "Skriv en gyldig mailadresse" },
    ],
  },
];

export const headlines = {
  default: {
    title: "Hvordan klarer din hjemmeside sig?",
    lead: "Få et gratis tjek af hastighed, mobil og Google på 30 sekunder, og et prisoverslag på det, der bør laves.",
  },
} as const;

export type HeadlineKey = keyof typeof headlines;

export const platform = {
  key: "hjemmesidetjek",
  name: "Hjemmeside-tjek",
  wordmark: "hjemmeside-tjek",
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://www.hjemmeside-tjek.dk").replace(/\/$/, ""),
  title: "Gratis tjek af din hjemmeside",
  description:
    "Tjek din hjemmesides hastighed, mobilvisning og synlighed på Google gratis på 30 sekunder, og få et prisoverslag på ny hjemmeside, optimering eller hosting.",
  /** Farver – resten af designsystemet deles med Marketingtjekket */
  colors: { primary: "#1D3F72", primaryDeep: "#132C52", tint: "#EEF2F8" },
  company,
  responseTime,
  /** Meta-datasæt for hjemmeside-tjek.dk. Tom = ingen pixel, før der er oprettet et datasæt. */
  metaPixelId: process.env.NEXT_PUBLIC_META_PIXEL_ID || "",
  bookingUrl: process.env.NEXT_PUBLIC_BOOKING_URL || "https://calendly.com/olivernohr/marketing-tjek",
  sender: `Hjemmeside-tjek er udviklet og drevet af ${company.shortName}.`,
  /** Mailemne og overskrifter brugt i lead-mails og tak-side */
  leadNoun: "hjemmesidetjek",
  thanksTitle: "Tak! Vi går i gang med dit prisoverslag.",

  trust: ["Gratis", "Svar på 30 sekunder", "Prisoverslag uden binding", `Opkald inden for ${responseTime}`],

  process: [
    { title: "Tjek din hjemmeside", text: "Skriv adressen. På cirka 30 sekunder får du en score for hastighed, mobil, Google og teknik." },
    { title: "Fortæl hvad du har brug for", text: "Ny hjemmeside, forbedringer, hosting eller service. Fem korte spørgsmål, så rammer prisoverslaget rigtigt." },
    { title: "Få dit prisoverslag", text: `Inden for ${responseTime} får du et prisoverslag, og vi ringer kort og gennemgår det med dig. Helt uforpligtende.` },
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
    { q: "Hvad hvis jeg ikke har en hjemmeside endnu?", a: "Så springer du tjekket over og udfylder bare formularen. Du får et prisoverslag på en ny hjemmeside." },
    { q: "Hvorfor er min score lav?", a: "Googles mobilmåling er streng og måler på en langsom telefon. Selv gode sider kan ligge under 70. Det vigtigste er, hvad der trækker ned, og det gennemgår vi i prisoverslaget." },
    { q: "Hvornår hører jeg fra jer?", a: `Inden for ${responseTime}. Vi ringer fra ${company.phone}. Du kan også selv booke et tidspunkt, når du har sendt formularen.` },
    { q: "Hvordan tjener I penge på tjenesten?", a: `Tjekket er gratis, fordi nogle bagefter vælger at få ${company.shortName} til at lave arbejdet. Det er ikke en betingelse.` },
  ],

  form,
};

export type Platform = typeof platform;
