import { Activity, Cable, Settings2, Sparkles } from "lucide-react";
import { AvatarChip } from "../ui/avatar-chip";
import { cn } from "../../lib/cn";
import type { UserProfile } from "../../types/models";

type SidebarProps = {
  profile?: UserProfile | null;
  currentView: "dashboard" | "settings";
  onViewChange: (view: "dashboard" | "settings") => void;
};

export function Sidebar({ profile, currentView, onViewChange }: SidebarProps) {
  return (
    <aside className="glass-panel flex w-[288px] flex-col rounded-[2rem] p-5">
      <div className="flex items-center gap-3 rounded-3xl border border-white/5 bg-white/5 p-3">
        <div className="rounded-2xl bg-forge-accent/15 p-3 text-forge-accent">
          <Cable className="h-6 w-6" />
        </div>
        <div>
          <div className="font-display text-lg font-semibold text-white">TunnelForge</div>
          <div className="text-sm text-forge-400">Minecraft-first desktop tunneling</div>
        </div>
      </div>

      <div className="mt-6 rounded-[1.75rem] border border-white/5 bg-black/10 p-4">
        <div className="flex items-center gap-3">
          <AvatarChip src={profile?.avatarDataUrl} label={profile?.displayName ?? "Profile"} />
          <div>
            <p className="text-sm text-forge-400">Pilot profile</p>
            <p className="text-base font-semibold text-white">{profile?.displayName ?? "Unconfigured"}</p>
          </div>
        </div>
      </div>

      <nav className="mt-6 flex flex-1 flex-col gap-2">
        <button
          type="button"
          onClick={() => onViewChange("dashboard")}
          className={cn(
            "flex items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm transition",
            currentView === "dashboard"
              ? "bg-white/10 text-white"
              : "text-forge-300 hover:bg-white/5 hover:text-white",
          )}
        >
          <Sparkles className="h-4 w-4" />
          Dashboard
        </button>
        <button
          type="button"
          onClick={() => onViewChange("settings")}
          className={cn(
            "flex items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm transition",
            currentView === "settings"
              ? "bg-white/10 text-white"
              : "text-forge-300 hover:bg-white/5 hover:text-white",
          )}
        >
          <Settings2 className="h-4 w-4" />
          Settings
        </button>
      </nav>

      <div className="rounded-[1.75rem] border border-forge-accent/15 bg-forge-accent/5 p-4">
        <div className="flex items-center gap-3">
          <Activity className="h-5 w-5 text-forge-accent" />
          <div>
            <p className="text-sm font-medium text-white">Mock relay mode</p>
            <p className="text-xs leading-5 text-forge-300">
              MVP endpoints are simulated so we can validate flow and architecture without overpromising hosted relay readiness.
            </p>
          </div>
        </div>
      </div>
    </aside>
  );
}

