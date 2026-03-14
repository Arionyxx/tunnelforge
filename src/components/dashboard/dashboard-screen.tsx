import { Globe2, Radar, Server, Sparkles } from "lucide-react";
import { CreateTunnelDialog } from "../tunnels/create-tunnel-dialog";
import { TunnelCard } from "../tunnels/tunnel-card";
import { ActivityPanel } from "./activity-panel";
import { StatCard } from "./stat-card";
import { AvatarChip } from "../ui/avatar-chip";
import { sampleTunnels } from "../../lib/sample-data";
import { useAppStore } from "../../state/use-app-store";
import type { UserProfile } from "../../types/models";

export function DashboardScreen({ profile }: { profile: UserProfile }) {
  const tunnels = useAppStore((state) => state.tunnels);
  const logs = useAppStore((state) => state.logs);
  const tunnelAction = useAppStore((state) => state.tunnelAction);

  const runningCount = tunnels.filter((tunnel) => tunnel.status === "Running").length;
  const regions = new Set(tunnels.map((tunnel) => tunnel.region));

  return (
    <div className="space-y-6">
      <section className="glass-panel rounded-[2rem] p-7">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <AvatarChip src={profile.avatarDataUrl} label={profile.displayName} size="lg" />
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-white/5 bg-white/5 px-3 py-1 text-xs uppercase tracking-[0.24em] text-forge-500">
                <Sparkles className="h-3.5 w-3.5" />
                Welcome back
              </div>
              <h1 className="mt-3 text-3xl font-semibold text-white">{profile.displayName}</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-forge-400">
                Forge clean, account-free tunnels for Minecraft LAN sessions and home servers. EU and Canada relays are modeled first, with room for future relay providers.
              </p>
            </div>
          </div>
          <CreateTunnelDialog />
        </div>
      </section>

      <div className="grid gap-4 xl:grid-cols-3">
        <StatCard
          label="Active tunnels"
          value={String(runningCount)}
          detail={runningCount > 0 ? "Mock runtime is simulating health and traffic." : "Create a tunnel to spin up the first route."}
          icon={<Server className="h-5 w-5" />}
        />
        <StatCard
          label="Relay footprint"
          value={regions.size > 0 ? `${regions.size} regions` : "2 regions"}
          detail="EU and Canada are the first relay targets for the provider abstraction."
          icon={<Globe2 className="h-5 w-5" />}
        />
        <StatCard
          label="Inspection mode"
          value="Windows"
          detail="TCP listener + PID lookup with Minecraft-aware Java heuristics."
          icon={<Radar className="h-5 w-5" />}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_0.9fr]">
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-white">Tunnel control room</h2>
              <p className="mt-1 text-sm text-forge-400">Real local persistence, mock relay execution, honest MVP status.</p>
            </div>
          </div>

          {tunnels.length > 0 ? (
            tunnels.map((tunnel) => (
              <TunnelCard key={tunnel.id} tunnel={tunnel} onAction={tunnelAction} />
            ))
          ) : (
            <div className="glass-panel rounded-[2rem] p-6">
              <h3 className="text-lg font-semibold text-white">No tunnels yet</h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-forge-400">
                TunnelForge is ready for your first route. The preview cards below show how the control room looks once tunnels are in motion.
              </p>
              <div className="mt-5 space-y-4">
                {sampleTunnels.map((tunnel) => (
                  <TunnelCard key={tunnel.id} tunnel={tunnel} onAction={() => undefined} />
                ))}
              </div>
            </div>
          )}
        </section>

        <ActivityPanel logs={logs} />
      </div>
    </div>
  );
}

