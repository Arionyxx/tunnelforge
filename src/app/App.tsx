import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { DashboardScreen } from "../components/dashboard/dashboard-screen";
import { OnboardingScreen } from "../components/onboarding/onboarding-screen";
import { Sidebar } from "../components/shell/sidebar";
import { SettingsPanel } from "../components/settings/settings-panel";
import { ToastHost } from "../components/ui/toast-host";
import { useAppStore } from "../state/use-app-store";

export function App() {
  const initialize = useAppStore((state) => state.initialize);
  const ready = useAppStore((state) => state.ready);
  const bootstrapping = useAppStore((state) => state.bootstrapping);
  const profile = useAppStore((state) => state.profile);
  const [view, setView] = useState<"dashboard" | "settings">("dashboard");

  useEffect(() => {
    void initialize();
  }, [initialize]);

  if (!ready || bootstrapping) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <div className="glass-panel flex items-center gap-4 rounded-[2rem] px-8 py-6">
          <LoaderCircle className="h-6 w-6 animate-spin text-forge-accent" />
          <div>
            <div className="text-lg font-semibold text-white">Booting TunnelForge</div>
            <div className="text-sm text-forge-400">Loading local profile, settings, and tunnel state.</div>
          </div>
        </div>
      </main>
    );
  }

  if (!profile) {
    return (
      <>
        <OnboardingScreen />
        <ToastHost />
      </>
    );
  }

  return (
    <>
      <main className="app-shell min-h-screen p-6">
        <div className="mx-auto flex max-w-[1680px] gap-6">
          <Sidebar profile={profile} currentView={view} onViewChange={setView} />
          <div className="flex-1">
            {view === "dashboard" ? <DashboardScreen profile={profile} /> : <SettingsPanel profile={profile} />}
          </div>
        </div>
      </main>
      <ToastHost />
    </>
  );
}

