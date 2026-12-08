"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

const links = [
  { href: "/app/profil", label: "Profil" },
  { href: "/app/mappe", label: "Mappe" },
  { href: "/app/kurzinfos", label: "Kurzinfos" },
  { href: "/app/video", label: "Video" },
  { href: "/app/analytics", label: "Analytics" },
];

export function AppNav() {
  const pathname = usePathname();
  const router = useRouter();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  return (
    <aside className="flex w-full flex-col gap-6 border-b border-white/10 pb-4 md:w-52 md:border-b-0 md:border-r md:pb-0 md:pr-6">
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-accent">Portal</p>
        <p className="font-[family-name:var(--font-source)] text-lg">Bewerbung</p>
      </div>
      <nav className="flex flex-wrap gap-2 md:flex-col">
        {links.map((l) => {
          const active = pathname.startsWith(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-md px-3 py-2 text-sm ${
                active
                  ? "bg-accent/15 text-accent"
                  : "text-muted hover:bg-white/5 hover:text-text"
              }`}
            >
              {l.label}
            </Link>
          );
        })}
      </nav>
      <button
        type="button"
        onClick={() => void logout()}
        className="mt-auto self-start text-sm text-muted hover:text-text"
      >
        Abmelden
      </button>
    </aside>
  );
}
