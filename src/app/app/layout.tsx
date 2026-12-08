import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { AppClientChrome } from "@/components/AppClientChrome";
import { AppNav } from "@/components/AppNav";
import { SiteFooter } from "@/components/SiteFooter";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <div className="flex min-h-screen flex-col">
      <AppNav />
      <AppClientChrome />
      <main id="inhalt" className="container flex-1 py-[var(--s-6)] md:py-[var(--s-7)]">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
