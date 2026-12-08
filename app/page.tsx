import Landing from "@/components/Landing";
import { platform } from "@/lib/platform";

export const metadata = {
  alternates: { canonical: "/" },
};

export default function Home() {
  const c = platform.company;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Service",
        name: platform.name,
        description: platform.description,
        areaServed: "DK",
        offers: { "@type": "Offer", price: "0", priceCurrency: "DKK" },
        provider: {
          "@type": "Organization",
          name: c.name,
          vatID: `DK${c.cvr}`,
          address: { "@type": "PostalAddress", streetAddress: c.street, postalCode: c.zip, addressLocality: c.city, addressCountry: "DK" },
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: platform.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Landing />
    </>
  );
}
