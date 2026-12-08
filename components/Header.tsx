import { platform } from "@/lib/platform";
import Link from "next/link";
import Logo from "./Logo";
import StartButton from "./StartButton";

export default function Header() {
  return (
    <header className="header">
      <div className="wrap header__inner">
        <Link href="/" className="header__home" aria-label={`${platform.name}, forside`}>
          <Logo />
        </Link>
        <nav className="header__nav" aria-label="Hovedmenu">
          <Link href="/spoergsmaal">Spørgsmål</Link>
          <StartButton className="btn btn--small" target="scan-url">Tjek din side</StartButton>
        </nav>
      </div>
    </header>
  );
}
