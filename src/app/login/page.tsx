import Link from "next/link";
import { Card } from "@/components/ui";
import { AUTH_CLOSED_MESSAGE, AUTH_LOGIN_ENABLED } from "@/lib/auth-access";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  if (!AUTH_LOGIN_ENABLED) {
    return (
      <main id="inhalt" className="container flex min-h-screen max-w-md items-center py-[var(--s-6)]">
        <Card
          title="Anmeldung geschlossen"
          tip="Öffentlicher Login ist deaktiviert. Bestehende Sessions bleiben gültig."
          description={AUTH_CLOSED_MESSAGE}
          className="w-full"
        >
          <p className="text-sm text-muted">
            Soft-Launch: der öffentliche Zugang ist geschlossen. Eingeladene Nutzer melden sich über bestehende Sessions an.
          </p>
          <Link href="/" className="mt-6 inline-flex text-sm text-accent underline-offset-2 hover:underline">
            Zur Startseite
          </Link>
        </Card>
      </main>
    );
  }

  return <LoginForm />;
}
