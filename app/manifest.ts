import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Hjemmeside-tjekket",
    short_name: "Hjemmeside-tjekket",
    description: "Få et gratis tjek af din hjemmeside.",
    start_url: "/",
    display: "browser",
    background_color: "#ffffff",
    theme_color: "#1D3F72",
    lang: "da",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
