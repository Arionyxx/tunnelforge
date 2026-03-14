import { ArrowRight, ImagePlus, Sparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { AvatarChip } from "../ui/avatar-chip";
import { Button } from "../ui/button";
import { fileToDataUrl } from "../../lib/file-utils";
import { useAppStore } from "../../state/use-app-store";

export function OnboardingScreen() {
  const saveProfile = useAppStore((state) => state.saveProfile);
  const savingProfile = useAppStore((state) => state.savingProfile);
  const [displayName, setDisplayName] = useState("");
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const disabled = useMemo(() => !displayName.trim() || savingProfile, [displayName, savingProfile]);

  return (
    <main className="flex min-h-screen items-center justify-center px-8 py-12">
      <div className="glass-panel grid w-full max-w-6xl overflow-hidden rounded-[2.5rem] lg:grid-cols-[1.15fr_0.85fr]">
        <section className="relative overflow-hidden p-10 lg:p-14">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(93,228,199,0.18),transparent_30%),radial-gradient(circle_at_80%_20%,rgba(103,183,255,0.18),transparent_24%)]" />
          <div className="relative">
            <div className="inline-flex items-center gap-2 rounded-full border border-forge-accent/20 bg-forge-accent/10 px-4 py-2 text-sm text-forge-accent">
              <Sparkles className="h-4 w-4" />
              TunnelForge setup
            </div>
            <h1 className="mt-6 max-w-xl font-display text-5xl font-semibold leading-tight text-white">
              Share your local Minecraft world without fighting your router.
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-8 text-forge-300">
              TunnelForge is the premium desktop path for LAN sharing and home server exposure. No account wall. No browser dashboard. Just your name, your avatar, and a clean tunnel control room.
            </p>

            <div className="mt-10 grid gap-4 md:grid-cols-3">
              <FeatureCard title="No account required" description="Local-first profile and settings stored on your machine." />
              <FeatureCard title="Windows-first inspection" description="Best-effort PID, process, and Minecraft/Java hints per port." />
              <FeatureCard title="Clean relay architecture" description="Mock provider now, real provider boundary ready for later." />
            </div>
          </div>
        </section>

        <section className="border-l border-white/5 bg-black/15 p-10 lg:p-14">
          <div className="mx-auto max-w-md">
            <div className="text-sm uppercase tracking-[0.28em] text-forge-500">Profile setup</div>
            <h2 className="mt-4 text-3xl font-semibold text-white">First run, forged properly.</h2>
            <p className="mt-3 text-sm leading-6 text-forge-400">
              Pick a display name and optionally import an avatar from your PC. Your avatar is stored locally for reliable display even if the original file moves later.
            </p>

            <div className="mt-8 flex justify-center">
              <AvatarChip src={avatarDataUrl} label={displayName || "New profile"} size="lg" />
            </div>

            <div className="mt-8 space-y-4">
              <label className="block">
                <span className="mb-2 block text-sm font-medium text-forge-300">Display name</span>
                <input
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="AlexTheHost"
                  className="w-full rounded-2xl border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-forge-500"
                />
              </label>

              <label className="block">
                <span className="mb-2 block text-sm font-medium text-forge-300">Profile picture</span>
                <div className="rounded-[1.75rem] border border-dashed border-white/10 bg-white/5 p-4">
                  <input
                    type="file"
                    accept="image/*"
                    className="block w-full text-sm text-forge-300 file:mr-4 file:rounded-xl file:border-0 file:bg-forge-accent file:px-3 file:py-2 file:font-medium file:text-forge-950"
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      setAvatarDataUrl(await fileToDataUrl(file));
                    }}
                  />
                  <div className="mt-3 flex items-center gap-2 text-xs text-forge-500">
                    <ImagePlus className="h-4 w-4" />
                    Optional, imported into local app storage for persistence.
                  </div>
                </div>
              </label>
            </div>

            {error ? <p className="mt-4 text-sm text-forge-rose">{error}</p> : null}

            <Button
              className="mt-8 w-full justify-center py-3"
              disabled={disabled}
              onClick={async () => {
                if (!displayName.trim()) {
                  setError("Display name is required.");
                  return;
                }

                setError(null);
                try {
                  await saveProfile({
                    displayName: displayName.trim(),
                    avatarDataUrl,
                  });
                } catch (saveError) {
                  setError(saveError instanceof Error ? saveError.message : "Unable to save profile.");
                }
              }}
            >
              <ArrowRight className="h-4 w-4" />
              Enter dashboard
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}

function FeatureCard({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-black/15 p-5">
      <div className="text-lg font-medium text-white">{title}</div>
      <p className="mt-2 text-sm leading-6 text-forge-400">{description}</p>
    </div>
  );
}
