import { cn } from "../../lib/cn";
import type { TunnelStatus } from "../../types/models";

const colors: Record<TunnelStatus, string> = {
  Draft: "bg-white/10 text-forge-300",
  Starting: "bg-forge-blue/15 text-forge-blue",
  Running: "bg-forge-accent/15 text-forge-accent",
  Stopped: "bg-forge-amber/15 text-forge-amber",
  Error: "bg-forge-rose/15 text-forge-rose",
};

export function StatusBadge({ status }: { status: TunnelStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium",
        colors[status],
      )}
    >
      <span
        className={cn(
          "status-dot",
          status === "Running" && "bg-forge-accent",
          status === "Starting" && "bg-forge-blue",
          status === "Stopped" && "bg-forge-amber",
          status === "Error" && "bg-forge-rose",
          status === "Draft" && "bg-forge-400",
        )}
      />
      {status}
    </span>
  );
}

