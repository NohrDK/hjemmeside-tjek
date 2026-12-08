import type { Metadata } from "next";
import { platform as site } from "@/lib/platform";

export const metadata: Metadata = {
  title: "Privatlivspolitik",
  alternates: { canonical: "/privatlivspolitik" },
};

export default function PrivacyPage() {
  const c = site.company;
  return (
    <>
      <section className="pagehead">
        <div className="wrap">
          <h1 className="h1">Privatlivspolitik</h1>
          <p className="intro">Senest opdateret december 2026.</p>
        </div>
      </section>
      <section className="section">
        <div className="wrap prose">
          <h2 className="h2">Dataansvarlig</h2>
          <p>
            Hjemmeside-tjekket drives af {c.name}, CVR {c.cvr}, {c.street}, {c.zip} {c.city}. Vi er
            dataansvarlige for de oplysninger, du giver os. Du kan kontakte os på{" "}
            <a href={`mailto:${c.email}`}>{c.email}</a>.
          </p>

          <h2 className="h2">Hvilke oplysninger vi behandler</h2>
          <p>
            Når du bestiller et prisoverslag, behandler vi dit navn, din telefon og mail, virksomhedens navn og
            hjemmeside samt de svar, du giver om din markedsføring. Kom du via en annonce, gemmer vi også kampagneoplysninger fra linket (fx kilde og kampagnenavn) sammen med din henvendelse. Til selve tjekket bruger vi derudover
            offentligt tilgængelige oplysninger om din virksomheds hjemmeside, annoncer og synlighed.
          </p>

          <h2 className="h2">Hvorfor og på hvilket grundlag</h2>
          <ul>
            <li>
              For at lave tjekket, ringe til dig og sende rapporten, fordi du har bedt om det
              (databeskyttelsesforordningens artikel 6, stk. 1, litra b).
            </li>
            <li>
              For at kunne følge op og fortælle om, hvordan Nohr Marketing kan hjælpe, ud fra vores legitime
              interesse i at markedsføre vores ydelser over for virksomheder, der har henvendt sig (artikel 6,
              stk. 1, litra f). Du kan til enhver tid bede os stoppe.
            </li>
            <li>
              Når du bestiller et prisoverslag, sender vi en krypteret (hashet) version af din mail, dit
              telefonnummer og dit fornavn samt din IP-adresse og browsertype til Meta, så vi kan måle, hvilke
              annoncer der giver henvendelser, og vise annoncerne til relevante virksomheder. Det sker ud fra vores
              legitime interesse i at måle og forbedre vores markedsføring (artikel 6, stk. 1, litra f), også hvis
              du ikke har accepteret marketingcookies. Du kan til enhver tid gøre indsigelse ved at skrive til os,
              og så sender vi ikke flere oplysninger om dig.
            </li>
            <li>
              Hjemmesiden bruger Meta Pixel for alle besøgende til at måle og målrette vores annoncer på Facebook og
              Instagram ud fra vores legitime interesse i at måle vores markedsføring (artikel 6, stk. 1, litra f).
              Cookies fra LinkedIn bruges kun, hvis du har givet samtykke i cookiebanneret (artikel 6, stk. 1,
              litra a). Se <a href="/cookiepolitik">cookiepolitikken</a>.
            </li>
          </ul>

          <h2 className="h2">Når du tjekker en hjemmeside</h2>
          <p>
            Når du bruger tjekket, henter vi den offentlige hjemmeside, du har skrevet, og sender adressen til Googles
            PageSpeed Insights for at måle den. Resultatet gemmes kortvarigt (højst en time), så samme side ikke
            skal måles igen. Selve tjekket kræver ingen personoplysninger.
          </p>
          <p>
            For at beskytte tjekket mod robotter bruger vi Cloudflare Turnstile. Når du starter et tjek, undersøger
            Cloudflare kortvarigt teknisk information fra din browser, fx IP-adresse og browsertype, for at vurdere, om
            du er et menneske. Det sker for at forhindre misbrug (legitim interesse), og Cloudflare bruger ikke
            oplysningerne til markedsføring.
          </p>
          <p>
            Beder du om den fulde rapport, skriver du navn, telefon og mail. Vi sender rapporten til din mail, gemmer
            henvendelsen og må ringe kort til dig om den, som du har givet lov til i formularen.
          </p>

          <h2 className="h2">Hvem vi deler med</h2>
          <p>
            Vi sælger ikke og giver ikke dine oplysninger videre til andre virksomheder. Vi bruger
            databehandlere til at drive siden: Vercel (hosting), Cloudflare (beskyttelse mod robotter), Resend (afsendelse af mails) og Google (opbevaring af henvendelser i Google Sheets). Booker du selv en samtale, sker det i Calendly, som behandler de oplysninger, du indtaster dér. Hashede
            kontaktoplysninger deles med Meta som beskrevet ovenfor.
            Nogle af disse leverandører er placeret i USA. Overførsler sker på grundlag af EU-U.S. Data Privacy
            Framework eller EU-Kommissionens standardkontraktbestemmelser.
          </p>

          <h2 className="h2">Hvor længe vi gemmer oplysningerne</h2>
          <p>
            Bliver du ikke kunde, sletter vi dine oplysninger senest 12 måneder efter din henvendelse. Bliver du
            kunde, gemmer vi dem, så længe samarbejdet varer, og derefter så længe bogføringsloven kræver det.
          </p>

          <h2 className="h2">Dine rettigheder</h2>
          <p>
            Du har ret til indsigt, berigtigelse, sletning, begrænsning, dataportabilitet og til at gøre
            indsigelse mod behandlingen. Har du givet samtykke, kan du trække det tilbage. Skriv til{" "}
            <a href={`mailto:${c.email}`}>{c.email}</a>. Du kan klage til Datatilsynet, datatilsynet.dk.
          </p>
        </div>
      </section>
    </>
  );
}
