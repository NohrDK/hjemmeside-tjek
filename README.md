# Hjemmeside-tjekket

Gratis tjek af en hjemmeside (hastighed, SEO, tilgængelighed, teknik og kontaktmuligheder) og et prisoverslag
fra Nohr Marketing ApS på ny hjemmeside, forbedringer, hosting eller serviceaftale.
Søsterside til Marketingtjekket – samme formularmotor, mails, ark og sporing.

## Sider

| Sti | Indhold |
| --- | --- |
| `/` | Scanner øverst, to veje: "Ret min hjemmeside" (rettelser forvalgt fra scanningen) og "Ny hjemmeside", forløb, ydelser, FAQ |
| `/tjek` | Formularen alene (fx til annoncer uden scanner) |
| `/tak?vej=fix\|ny` | Kvittering, Calendly og krydssalg (Marketingtjekket eller lanceringskampagne) |
| `/spoergsmaal`, `/privatlivspolitik`, `/cookiepolitik` | Øvrige sider |
| `/api/scan?url=` | Kører Google PageSpeed Insights (mobil) og egne tjek af HTML'en |
| `/api/lead` | Modtager formularen med scannerens resultat, gemmer i Sheets og sender mails |

## Scanneren

- Bruger Google PageSpeed Insights v5 (mobil) for hastighed, SEO, tilgængelighed og best practices.
- Henter desuden forsiden og tjekker HTTPS, klikbart telefonnummer, formular, titel, beskrivelse, H1 og viewport.
- Resultater gemmes i hukommelsen i en time, og hver IP kan højst lave 6 tjek i minuttet.
- Adresser, der peger på interne netværk, afvises (også efter omdirigeringer).
- Sæt `PAGESPEED_API_KEY` for højere grænser (Google Cloud → slå "PageSpeed Insights API" til → opret API-nøgle).
- Kræver at funktioner må køre op til 60 sekunder (Vercel Pro).

## Opsætning

Se `.env.example`. Resend, Google-servicekonto og Calendly kan deles med Marketingtjekket.
Læg kolonneoverskrifterne fra `SHEET_COLUMNS` i `lib/sheets.ts` i række 1 på fanen `Hjemmeside-tjekket`.
