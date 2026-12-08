import type { Metadata } from "next";
import { platform } from "@/lib/platform";
import BookingInline from "@/components/BookingInline";
import { LogoMark } from "@/components/Logo";

export const metadata: Metadata = {
  title: "Tak! Vi går i gang med dit prisoverslag",
  robots: { index: false, follow: false },
};

const next = [
  { title: "Vi kigger på dine svar og din hjemmeside", text: "Har du tjekket en hjemmeside, bruger vi resultatet til at se, hvad der bør laves." },
  { title: "Vi laver dit prisoverslag", text: "Du får en pris på det, du har brug for: ny side, forbedringer, hosting eller service." },
  { title: `Vi ringer inden for ${platform.responseTime}`, text: "Vi gennemgår prisoverslaget kort med dig. Helt uforpligtende." },
];

export default function ThanksPage() {
  const phone = platform.company.phone;
  return (
    <section className="thanks">
      <div className="wrap narrow">
        <LogoMark className="bigtick" />
        <h1 className="h1">{platform.thanksTitle}</h1>
        <p className="intro">Du får prisoverslaget på mail, og vi ringer kort for at gennemgå det.</p>

        <h2 className="h2">Hvad sker der nu?</h2>
        <ol className="steps steps--stacked">
          {next.map((s, i) => (
            <li key={s.title} className="steps__item">
              <span className="steps__num" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <h3 className="h3">{s.title}</h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <p className="phonebox">
          Hold øje med et opkald fra <a href={`tel:+45${phone.replace(/\s/g, "")}`}>{phone}</a>
        </p>

        <div className="booking">
          <h2 className="booking__title">Vil du selv vælge et tidspunkt?</h2>
          <p className="booking__text">Book en kort samtale, når det passer dig bedst.</p>
          <BookingInline url={platform.bookingUrl} />
          <p className="booking__meta">Gratis og uforpligtende</p>
        </div>

        <p className="sender thanks__sender">{platform.sender}</p>
      </div>
    </section>
  );
}
