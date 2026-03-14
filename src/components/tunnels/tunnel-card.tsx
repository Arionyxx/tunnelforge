import { Copy, PauseCircle, PlayCircle, RefreshCcw, Trash2 } from "lucide-react";
import { Button } from "../ui/button";
import { StatusBadge } from "../ui/status-badge";
import type { TunnelRecord } from "../../types/models";

function formatBytes(value: number) {
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function formatUptime(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
}

export function TunnelCard({
  tunnel,
  onAction,
}: {
  tunnel: TunnelRecord;
  onAction: (action: "start" | "stop" | "restart" | "delete", tunnelId: string) => void;
}) {
  const endpoint = tunnel.publicHostname
    ? `${tunnel.publicHostname}${tunnel.publicPort ? `:${tunnel.publicPort}` : ""}`
    : "Not assigned";

  return (
    <article className="glass-panel rounded-[2rem] p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h3 className="text-xl font-semibold text-white">{tunnel.nickname || `Port ${tunnel.localPort}`}</h3>
            <StatusBadge status={tunnel.status} />
          </div>
          <p className="mt-2 text-sm text-forge-400">
            {tunnel.lastInspection?.appType ?? "Process unknown"} • Local port {tunnel.localPort} • {tunnel.region}
          </p>
        </div>
        <div className="rounded-2xl border border-white/5 bg-black/10 px-4 py-3 text-right">
          <div className="text-xs uppercase tracking-[0.2em] text-forge-500">Public endpoint</div>
          <div className="mt-1 font-mono text-sm text-white">{endpoint}</div>
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-4">
        <div className="rounded-2xl border border-white/5 bg-black/10 p-4">
          <div className="text-xs uppercase tracking-[0.18em] text-forge-500">Latency</div>
          <div className="mt-2 text-lg font-semibold text-white">
            {tunnel.runtimeStats.latencyMs ? `${tunnel.runtimeStats.latencyMs} ms` : "--"}
          </div>
        </div>
        <div className="rounded-2xl border border-white/5 bg-black/10 p-4">
          <div className="text-xs uppercase tracking-[0.18em] text-forge-500">Uptime</div>
          <div className="mt-2 text-lg font-semibold text-white">{formatUptime(tunnel.runtimeStats.uptimeSeconds)}</div>
        </div>
        <div className="rounded-2xl border border-white/5 bg-black/10 p-4">
          <div className="text-xs uppercase tracking-[0.18em] text-forge-500">Inbound</div>
          <div className="mt-2 text-lg font-semibold text-white">{formatBytes(tunnel.runtimeStats.bytesIn)}</div>
        </div>
        <div className="rounded-2xl border border-white/5 bg-black/10 p-4">
          <div className="text-xs uppercase tracking-[0.18em] text-forge-500">Outbound</div>
          <div className="mt-2 text-lg font-semibold text-white">{formatBytes(tunnel.runtimeStats.bytesOut)}</div>
        </div>
      </div>

      {tunnel.lastInspection ? (
        <div className="mt-4 rounded-2xl border border-white/5 bg-white/5 p-4 text-sm text-forge-300">
          {tunnel.lastInspection.summary}
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-3">
        {tunnel.status === "Running" ? (
          <Button variant="secondary" onClick={() => onAction("stop", tunnel.id)}>
            <PauseCircle className="h-4 w-4" />
            Stop
          </Button>
        ) : (
          <Button onClick={() => onAction("start", tunnel.id)}>
            <PlayCircle className="h-4 w-4" />
            Start
          </Button>
        )}
        <Button variant="secondary" onClick={() => onAction("restart", tunnel.id)}>
          <RefreshCcw className="h-4 w-4" />
          Restart
        </Button>
        <Button
          variant="ghost"
          disabled={!tunnel.publicHostname}
          onClick={async () => {
            if (tunnel.publicHostname) {
              await navigator.clipboard.writeText(endpoint);
            }
          }}
        >
          <Copy className="h-4 w-4" />
          Copy endpoint
        </Button>
        <Button variant="danger" onClick={() => onAction("delete", tunnel.id)}>
          <Trash2 className="h-4 w-4" />
          Delete
        </Button>
      </div>
    </article>
  );
}

