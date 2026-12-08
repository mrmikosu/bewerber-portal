"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggle } from "@/components/ThemeToggle";

const links = [
  { href: "/app", label: "Übersicht", exact: true },
  { href: "/app/profil", label: "Profil" },
  { href: "/app/mappe", label: "Mappe" },
  { href: "/app/kurzinfos", label: "Druckkarten" },
  { href: "/app/qr", label: "QR" },
  { href: "/app/analytics", label: "Analytics" },
  { href: "/app/settings", label: "Einstellungen" },
];

export function AppNav() {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  function isActive(href: string, exact?: boolean) {
    return exact ? pathname === href : pathname.startsWith(href);
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-bg/85 backdrop-blur-md">
        <div className="container flex h-16 items-center justify-between gap-4">
          <BrandLogo href="/app" layout="compact" />

          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Hauptnavigation">
            {links.map((l) => {
              const active = isActive(l.href, l.exact);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={`relative px-2.5 py-2 text-[length:var(--fs-sm)] transition-colors duration-150 ${
                    active ? "text-text font-medium" : "text-muted hover:text-text"
                  }`}
                >
                  {l.label}
                  {active ? (
                    <span className="absolute inset-x-2.5 -bottom-0.5 h-0.5 rounded-full bg-accent" />
                  ) : null}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle className="hidden sm:inline-flex" />
            <button
              type="button"
              onClick={() => void logout()}
              className="hidden h-11 items-center rounded-full border border-border px-4 text-[length:var(--fs-sm)] text-muted transition hover:border-accent hover:text-text sm:inline-flex"
            >
              Abmelden
            </button>
            <button
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={open ? "Menü schließen" : "Menü öffnen"}
              onClick={() => setOpen((v) => !v)}
            >
              <span className="sr-only">Menü</span>
              <span aria-hidden className="flex w-4 flex-col gap-1">
                <span className="block h-0.5 bg-text" />
                <span className="block h-0.5 bg-text" />
                <span className="block h-0.5 bg-text" />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Rendered outside <header> so backdrop-filter does not trap position:fixed */}
      {open ? (
        <div
          id="mobile-nav"
          className="fixed inset-0 z-50 overflow-y-auto bg-bg px-[var(--gutter)] py-6 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
        >
          <div className="mb-8 flex items-center justify-between">
            <p className="font-display text-xl font-semibold">Menü</p>
            <button
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border"
              aria-label="Menü schließen"
              onClick={() => setOpen(false)}
            >
              ✕
            </button>
          </div>
          <nav className="flex flex-col gap-2" aria-label="Mobilnavigation">
            {links.map((l) => {
              const active = isActive(l.href, l.exact);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className={`rounded-[var(--r-md)] px-4 py-3 text-lg ${
                    active ? "bg-surface-2 font-medium text-accent" : "text-text"
                  }`}
                >
                  {l.label}
                </Link>
              );
            })}
          </nav>
          <div className="mt-8 flex flex-wrap gap-3 border-t border-border pt-6">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex h-11 items-center rounded-full border border-border px-4 text-sm"
            >
              Abmelden
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
