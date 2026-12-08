import Link from "next/link";
import type { Metadata } from "next";
import { platform } from "@/lib/platform";
const faq = platform.faq;

export const metadata: Metadata = {
  title: "Spørgsmål og svar",
  description: "Svar på de mest almindelige spørgsmål om Hjemmeside-tjekket: pris, forløb, hvem der står bag og dine data.",
  alternates: { canonical: "/spoergsmaal" },
};

export default function FaqPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <section className="pagehead">
        <div className="wrap">
          <h1 className="h1">Spørgsmål og svar</h1>
        </div>
      </section>
      <section className="section">
        <div className="wrap faqwrap">
          <div className="faq">
            {faq.map((f) => (
              <details key={f.q} className="faq__item">
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
          <p className="more">
            Fandt du ikke svaret? <Link href="/">Tjek din hjemmeside</Link>, og spørg os, når vi ringer.
          </p>
        </div>
      </section>
    </>
  );
}
