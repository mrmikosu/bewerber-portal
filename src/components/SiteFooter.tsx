import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <nav aria-label="Fußzeile" className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span>Design, App &amp; Website von Michael Wollgramm</span>
            <span aria-hidden className="text-border">
              ·
            </span>
            <Link href="/impressum" className="underline-offset-2 hover:text-text hover:underline">
              Impressum
            </Link>
            <span aria-hidden className="text-border">
              ·
            </span>
            <Link href="/datenschutz" className="underline-offset-2 hover:text-text hover:underline">
              Datenschutz
            </Link>
          </div>
          <ThemeToggle />
        </nav>
      </div>
    </footer>
  );
}
