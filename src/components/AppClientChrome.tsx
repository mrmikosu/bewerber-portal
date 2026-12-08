"use client";

import { useCallback, useEffect, useState } from "react";
import { OnboardingWizard } from "@/components/OnboardingWizard";

export function AppClientChrome() {
  const [ready, setReady] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/settings/onboarding");
      if (!res.ok) {
        setShowOnboarding(false);
        return;
      }
      const data = (await res.json()) as { completed?: boolean };
      setShowOnboarding(!data.completed);
    } catch {
      setShowOnboarding(false);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    function onReset() {
      void refresh();
    }
    window.addEventListener("bp:onboarding-reset", onReset);
    return () => window.removeEventListener("bp:onboarding-reset", onReset);
  }, [refresh]);

  if (!ready) return null;

  return (
    <OnboardingWizard
      open={showOnboarding}
      onCompleted={() => setShowOnboarding(false)}
    />
  );
}

/** Call after Settings resets onboarding so the wizard opens without full reload. */
export function notifyOnboardingReset() {
  window.dispatchEvent(new Event("bp:onboarding-reset"));
}
