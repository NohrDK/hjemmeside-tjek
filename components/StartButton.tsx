"use client";

import { useRouter } from "next/navigation";

/**
 * Går til et element på samme side (standard: formularen #start), så UTM-parametrene i adressen bevares.
 * Findes elementet ikke, går den til /tjek.
 */
export default function StartButton({
  className = "btn",
  children,
  target = "start",
}: {
  className?: string;
  children: React.ReactNode;
  target?: string;
}) {
  const router = useRouter();
  function onClick(e: React.MouseEvent<HTMLAnchorElement>) {
    const el = document.getElementById(target);
    if (!el) return;
    e.preventDefault();
    const smooth = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "center" });
    setTimeout(() => {
      const focusable = el.matches("input,button,textarea,select") ? el : el.querySelector<HTMLElement>(".engine__title");
      (focusable as HTMLElement | null)?.focus({ preventScroll: true });
    }, 450);
  }
  return (
    <a href="/tjek" className={className} onClick={onClick} onMouseEnter={() => router.prefetch("/tjek")}>
      {children}
    </a>
  );
}
