import Link from "next/link";
import { Card } from "@/components/ui";
import { AUTH_REGISTER_CLOSED_MESSAGE, AUTH_REGISTER_ENABLED } from "@/lib/auth-access";
import { RegisterForm } from "./RegisterForm";

export default function RegisterPage() {
  if (!AUTH_REGISTER_ENABLED) {
    return (
      <main id="inhalt" className="container flex min-h-screen max-w-md items-center py-[var(--s-6)]">
        <Card title="Registrierung geschlossen" description={AUTH_REGISTER_CLOSED_MESSAGE} className="w-full">
          <p className="text-sm text-muted">
            Neue Konten können vorerst nicht angelegt werden.
          </p>
          <Link href="/login" className="mt-6 inline-flex text-sm text-accent underline-offset-2 hover:underline">
            Zur Anmeldung
          </Link>
        </Card>
      </main>
    );
  }

  return <RegisterForm />;
}
