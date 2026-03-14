import { useState } from "react";
import { Save } from "lucide-react";
import { AvatarChip } from "../ui/avatar-chip";
import { Button } from "../ui/button";
import type { UserProfile } from "../../types/models";
import { fileToDataUrl } from "../../lib/file-utils";
import { useAppStore } from "../../state/use-app-store";

export function SettingsPanel({ profile }: { profile: UserProfile }) {
  const updateProfile = useAppStore((state) => state.updateProfile);
  const updateSettings = useAppStore((state) => state.updateSettings);
  const settings = useAppStore((state) => state.settings);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null | undefined>(profile.avatarDataUrl);
  const [relayHost, setRelayHost] = useState(settings?.relayHost ?? "52.157.242.192");
  const [relayControlPort, setRelayControlPort] = useState(String(settings?.relayControlPort ?? 40000));
  const [relayPublicHost, setRelayPublicHost] = useState(settings?.relayPublicHost ?? settings?.relayHost ?? "52.157.242.192");
  const [relayPublicPort, setRelayPublicPort] = useState(String(settings?.relayPublicPort ?? 25565));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  return (
    <section className="glass-panel rounded-[2rem] p-7">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-white">Settings</h2>
          <p className="mt-2 text-sm text-forge-400">
            Local-first profile settings for the MVP. Theme and startup options are placeholders for future releases.
          </p>
        </div>
        <AvatarChip src={avatarDataUrl} label={displayName} size="lg" />
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-forge-300">Display name</span>
          <input
            value={displayName}
            onChange={(event) => setDisplayName(event.target.value)}
            className="w-full rounded-2xl border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-forge-500"
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-forge-300">Avatar image</span>
          <input
            type="file"
            accept="image/*"
            className="block w-full rounded-2xl border border-dashed border-white/10 bg-white/5 px-4 py-3 text-sm text-forge-300 file:mr-4 file:rounded-xl file:border-0 file:bg-forge-accent file:px-3 file:py-2 file:font-medium file:text-forge-950"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (file) {
                setAvatarDataUrl(await fileToDataUrl(file));
              }
            }}
          />
        </label>
      </div>

      <div className="mt-6 rounded-[2rem] border border-forge-blue/20 bg-forge-blue/10 p-5">
        <h3 className="text-lg font-semibold text-white">Experimental relay</h3>
        <p className="mt-2 text-sm leading-6 text-forge-300">
          This is the real proof-of-concept path. Point TunnelForge at your Azure VM control port and public Minecraft port. No domain is required yet; the VM IP works fine for testing.
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-forge-300">Relay host / IP</span>
            <input
              value={relayHost}
              onChange={(event) => setRelayHost(event.target.value)}
              className="w-full rounded-2xl border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-forge-500"
              placeholder="52.157.242.192"
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-forge-300">Control port</span>
            <input
              value={relayControlPort}
              onChange={(event) => setRelayControlPort(event.target.value.replace(/[^\d]/g, ""))}
              className="w-full rounded-2xl border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-forge-500"
              placeholder="40000"
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-forge-300">Public host shown to friends</span>
            <input
              value={relayPublicHost}
              onChange={(event) => setRelayPublicHost(event.target.value)}
              className="w-full rounded-2xl border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-forge-500"
              placeholder="52.157.242.192"
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-forge-300">Public Minecraft port</span>
            <input
              value={relayPublicPort}
              onChange={(event) => setRelayPublicPort(event.target.value.replace(/[^\d]/g, ""))}
              className="w-full rounded-2xl border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-forge-500"
              placeholder="25565"
            />
          </label>
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="rounded-[1.75rem] border border-white/10 bg-black/10 p-4">
          <div className="text-sm font-medium text-white">Theme</div>
          <div className="mt-2 text-sm text-forge-400">Dark premium theme only in MVP.</div>
        </div>
        <div className="rounded-[1.75rem] border border-white/10 bg-black/10 p-4">
          <div className="text-sm font-medium text-white">Startup behavior</div>
          <div className="mt-2 text-sm text-forge-400">Manual launch placeholder. Auto-start comes later.</div>
        </div>
        <div className="rounded-[1.75rem] border border-white/10 bg-black/10 p-4">
          <div className="text-sm font-medium text-white">Logs & debug</div>
          <div className="mt-2 text-sm text-forge-400">Activity feed is available on the dashboard.</div>
        </div>
      </div>

      {message ? <p className="mt-4 text-sm text-forge-400">{message}</p> : null}

      <div className="mt-6 flex justify-end">
        <Button
          disabled={busy || !displayName.trim()}
          onClick={async () => {
            setBusy(true);
            setMessage(null);
            try {
              await updateProfile({
                displayName: displayName.trim(),
                avatarDataUrl,
              });
              await updateSettings({
                relayHost: relayHost.trim() || null,
                relayControlPort: Number(relayControlPort || 40000),
                relayPublicHost: relayPublicHost.trim() || null,
                relayPublicPort: Number(relayPublicPort || 25565),
              });
              setMessage("Profile and relay settings updated successfully.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <Save className="h-4 w-4" />
          Save settings
        </Button>
      </div>
    </section>
  );
}
