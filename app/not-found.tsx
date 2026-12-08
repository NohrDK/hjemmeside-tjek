import Link from "next/link";
import type { Metadata } from "next";
import { LogoMark } from "@/components/Logo";

export const metadata: Metadata = {
  title: "Siden findes ikke",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <section className="thanks">
      <div className="wrap narrow">
        <LogoMark className="bigtick" />
        <h1 className="h1">Siden findes ikke</h1>
        <p className="intro">
          Linket er måske forkert, eller siden er flyttet. Du kan tjekke din hjemmeside gratis på forsiden.
        </p>
        <div className="notfound__actions">
          <Link href="/" className="btn btn--ghost">
            Gå til forsiden
          </Link>
        </div>
      </div>
    </section>
  );
}
