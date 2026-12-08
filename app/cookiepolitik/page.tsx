import type { Metadata } from "next";
import CookieSettingsButton from "@/components/CookieSettingsButton";

export const metadata: Metadata = {
  title: "Cookiepolitik",
  alternates: { canonical: "/cookiepolitik" },
};

const cookies = [
  { name: "mt_consent", owner: "Hjemmeside-tjekket", purpose: "Husker dit valg i cookiebanneret", type: "Nødvendig", age: "6 måneder" },
  { name: "_fbp", owner: "Meta", purpose: "Måler og målretter annoncer på Facebook og Instagram", type: "Marketing", age: "3 måneder" },
  { name: "_fbc", owner: "Meta", purpose: "Husker, hvilken annonce du kom fra", type: "Marketing", age: "3 måneder" },
  { name: "li_fat_id, lidc, bcookie", owner: "LinkedIn", purpose: "Måler og målretter annoncer på LinkedIn", type: "Marketing", age: "Op til 1 år" },
  { name: "Calendly-cookies", owner: "Calendly", purpose: "Får bookingkalenderen til at virke. Sættes kun, hvis du selv åbner kalenderen på tak-siden", type: "Funktionel", age: "Se calendly.com" },
];

export default function CookiePage() {
  return (
    <>
      <section className="pagehead">
        <div className="wrap">
          <h1 className="h1">Cookiepolitik</h1>
          <p className="intro">Senest opdateret december 2026.</p>
        </div>
      </section>
      <section className="section">
        <div className="wrap prose">
          <p>
            En cookie er en lille tekstfil, som gemmes i din browser. Vi bruger én nødvendig cookie, der husker
            dit valg. Meta Pixel og Metas cookies bruges for alle besøgende til at måle og målrette vores
            annoncer. Cookies fra LinkedIn sættes kun, hvis du klikker &quot;Accepter alle&quot;. Vores besøgsstatistik (Vercel Analytics) bruger ikke cookies og gemmer ikke oplysninger,
            der kan identificere dig.
          </p>
          <div className="tablewrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Cookie</th>
                  <th>Fra</th>
                  <th>Formål</th>
                  <th>Type</th>
                  <th>Varighed</th>
                </tr>
              </thead>
              <tbody>
                {cookies.map((c) => (
                  <tr key={c.name}>
                    <td>{c.name}</td>
                    <td>{c.owner}</td>
                    <td>{c.purpose}</td>
                    <td>{c.type}</td>
                    <td>{c.age}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <h2 className="h2">Skift eller træk dit samtykke tilbage</h2>
          <p>Du kan altid ændre dit valg her:</p>
          <CookieSettingsButton />
        </div>
      </section>
    </>
  );
}
