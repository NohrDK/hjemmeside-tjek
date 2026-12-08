import type { Metadata } from "next";
import FormEngine from "@/components/form/FormEngine";
import { platform } from "@/lib/platform";

export const metadata: Metadata = {
  title: "Få et prisoverslag",
  description: "Svar på fem korte spørgsmål, så får du et gratis prisoverslag på ny hjemmeside, forbedringer eller hosting.",
  alternates: { canonical: "/tjek" },
};

export default function CheckPage() {
  return (
    <section className="formpage">
      <div className="wrap narrow">
        <h1 className="h1">Få et gratis prisoverslag</h1>
        <p className="intro">Fem korte spørgsmål. Det tager omkring 2 minutter.</p>
        <div id="start" className="hero__form">
          <FormEngine platformKey={platform.key} steps={platform.form} flow="fix" variant="tjek-side" successHref="/tak?vej=fix" fallbackEmail={platform.company.email} />
          <p className="sender">{platform.sender}</p>
        </div>
      </div>
    </section>
  );
}
