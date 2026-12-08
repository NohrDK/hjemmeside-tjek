import { ImageResponse } from "next/og";
import { readFile } from "fs/promises";
import { join } from "path";

export const alt = "Hjemmeside-tjekket – få et gratis tjek af din hjemmeside";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage() {
  const [bold, medium] = await Promise.all([
    readFile(join(process.cwd(), "app/fonts/og-800.woff")),
    readFile(join(process.cwd(), "app/fonts/og-500.woff")),
  ]);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#1D3F72",
          color: "#fff",
          padding: "72px 80px",
          fontFamily: "Schibsted",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="64" height="64" viewBox="0 0 40 40">
            <circle cx="20" cy="20" r="18.5" fill="none" stroke="#F5D547" strokeWidth="3" />
            <circle cx="20" cy="20" r="13" fill="#F5D547" />
            <path d="M13.5 20.5l4.5 4.5 8.5-9.5" fill="none" stroke="#1D3F72" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1.5 }}>hjemmeside-tjekket</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontSize: 84, fontWeight: 800, lineHeight: 1, letterSpacing: -3, maxWidth: 900 }}>
            Hvordan klarer din hjemmeside sig?
          </div>
          <div style={{ display: "flex", gap: 28, fontSize: 30, fontWeight: 500, color: "#F5D547" }}>
            <span>Gratis</span>
            <span>Svar på 30 sekunder</span>
            <span>Prisoverslag</span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Schibsted", data: bold, weight: 800, style: "normal" },
        { name: "Schibsted", data: medium, weight: 500, style: "normal" },
      ],
    }
  );
}
