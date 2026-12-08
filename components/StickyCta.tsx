"use client";

import { useEffect, useState } from "react";
import StartButton from "./StartButton";

/**
 * Fast knap nederst på mobil. Skjules, når målet (scanner) eller formularen er i billedet,
 * så den aldrig dækker for formularens knapper.
 */
export default function StickyCta({ label, target = "start" }: { label: string; target?: string }) {
  const [show, setShow] = useState(false);
  // Når der er scannet, er der ikke mere at starte – så skjules knappen helt
  const [scanned, setScanned] = useState(false);
  useEffect(() => {
    const on = () => setScanned(true);
    window.addEventListener("scan:done", on);
    return () => window.removeEventListener("scan:done", on);
  }, []);

  useEffect(() => {
    const els = [document.getElementById(target)?.closest("section"), document.getElementById("start")?.closest("section")].filter(
      (x, i, a): x is HTMLElement => !!x && a.indexOf(x) === i
    );
    if (!els.length) return;
    const visible = new Map<Element, boolean>();
    let pastFirst = false;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        visible.set(e.target, e.isIntersecting);
        if (e.target === els[0]) pastFirst = !e.isIntersecting && e.boundingClientRect.top < 0;
      }
      setShow(pastFirst && ![...visible.values()].some(Boolean));
    });
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [target]);

  return (
    <div className={`sticky ${show && !scanned ? "is-shown" : ""}`} aria-hidden={!show || scanned}>
      <StartButton className="btn btn--wide" target={target}>
        {label}
      </StartButton>
    </div>
  );
}
