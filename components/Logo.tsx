import { platform } from "@/lib/platform";

/** Godkendt-stempel: ring + fyldt cirkel + flueben. `tone="dark"` til mørke baggrunde. */
export function LogoMark({ tone = "light", className = "" }: { tone?: "light" | "dark"; className?: string }) {
  const main = tone === "light" ? "var(--petrol)" : "var(--marker)";
  const tick = tone === "light" ? "var(--marker)" : "var(--petrol)";
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
      <circle cx="20" cy="20" r="18.5" fill="none" stroke={main} strokeWidth="3" />
      <circle cx="20" cy="20" r="13" fill={main} />
      <path d="M13.5 20.5l4.5 4.5 8.5-9.5" fill="none" stroke={tick} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo({ className = "", tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  return (
    <span className={`logo ${className}`}>
      <LogoMark tone={tone} className="logo__mark" />
      <span className="logo__word">{platform.wordmark}</span>
    </span>
  );
}
