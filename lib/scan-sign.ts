import { createHmac, createHash, timingSafeEqual } from "crypto";
import type { ScanResult } from "./scan-types";

/**
 * Scanresultatet signeres på serveren, så rapportmailen kun kan indeholde et resultat, vi selv har lavet.
 * Uden signatur kunne nogen bruge rapportmailen til at sende vilkårlig tekst fra vores domæne.
 */
function key() {
  const secret = process.env.SCAN_SECRET || process.env.RESEND_API_KEY || "lokal-udvikling";
  return createHash("sha256").update(`hjemmeside-tjekket-scan:${secret}`).digest();
}

/** Den del af resultatet, der signeres og sendes tilbage med formularen (uden det store mobilbillede) */
export function reportPart(r: ScanResult) {
  const { screenshot: _s, psiDetail: _d, sig: _g, ...rest } = r;
  void _s;
  void _d;
  void _g;
  return rest;
}

export function sign(data: unknown) {
  return createHmac("sha256", key()).update(JSON.stringify(data)).digest("base64url");
}

export function verify(data: unknown, sig: unknown) {
  if (typeof sig !== "string" || !sig) return false;
  const a = Buffer.from(sign(data));
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}
