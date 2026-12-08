import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#1D3F72" }}>
        <svg width="124" height="124" viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="18.5" fill="none" stroke="#F5D547" strokeWidth="3" />
          <circle cx="20" cy="20" r="13" fill="#F5D547" />
          <path d="M13.5 20.5l4.5 4.5 8.5-9.5" fill="none" stroke="#1D3F72" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    ),
    size
  );
}
