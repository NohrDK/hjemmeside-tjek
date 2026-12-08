import ScannerFlow from "./ScannerFlow";
import StickyCta from "./StickyCta";
import StartButton from "./StartButton";
import { flows, headlines, platform } from "@/lib/platform";

export default function Landing() {
  const h = headlines.default;
  const p = platform;

  return (
    <>
      <ScannerFlow
        title={h.title}
        lead={h.lead}
        trust={p.trust}
        flows={flows}
        platformKey={p.key}
        fallbackEmail={p.company.email}
        sender={p.sender}
      />

      <section className="section" aria-labelledby="forloeb">
        <div className="wrap">
          <h2 id="forloeb" className="h2">
            Sådan fungerer det
          </h2>
          <ol className="steps">
            {p.process.map((s, i) => (
              <li key={s.title} className="steps__item">
                <span className="steps__num" aria-hidden="true">
                  {i + 1}
                </span>
                <h3 className="h3">{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section section--tint" aria-labelledby="omraader">
        <div className="wrap">
          <h2 id="omraader" className="h2">
            Det tjekker vi
          </h2>
          <dl className="areas areas--four">
            {p.areas.map((a) => (
              <div key={a.title} className="areas__item">
                <dt>{a.title}</dt>
                <dd>{a.text}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="section" aria-labelledby="ydelser">
        <div className="wrap">
          <h2 id="ydelser" className="h2">
            Det kan du få et prisoverslag på
          </h2>
          <ul className="audiences">
            {p.services.map((a) => (
              <li key={a.title}>
                <strong>{a.title}.</strong> {a.text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section section--tint" aria-labelledby="ikke">
        <div className="wrap narrowcol">
          <h2 id="ikke" className="h2">
            Det gør vi ikke
          </h2>
          <ul className="notlist">
            {p.notDoing.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      </section>

      <section className="section" aria-labelledby="faq">
        <div className="wrap narrowcol">
          <h2 id="faq" className="h2">
            Ofte stillede spørgsmål
          </h2>
          <div className="faq">
            {p.faq.map((f) => (
              <details key={f.q} className="faq__item">
                <summary>{f.q}</summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="cta">
        <div className="wrap cta__inner">
          <h2 className="cta__title">Se, hvordan din hjemmeside klarer sig.</h2>
          <StartButton className="btn btn--light" target="scan-url">
            Tjek min hjemmeside
          </StartButton>
          <p className="cta__meta">Gratis. Svar på 30 sekunder.</p>
        </div>
      </section>

      <StickyCta label="Tjek min hjemmeside gratis" target="scan-url" />
    </>
  );
}
