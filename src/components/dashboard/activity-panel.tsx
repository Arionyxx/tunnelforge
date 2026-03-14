import { TerminalSquare } from "lucide-react";
import type { ActivityLogEntry } from "../../types/models";

const levelColor: Record<ActivityLogEntry["level"], string> = {
  info: "bg-forge-blue",
  success: "bg-forge-accent",
  warning: "bg-forge-amber",
  error: "bg-forge-rose",
};

export function ActivityPanel({ logs }: { logs: ActivityLogEntry[] }) {
  return (
    <section className="glass-panel rounded-[2rem] p-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-white">Recent activity</h3>
          <p className="text-sm text-forge-400">Local app events, provider updates, and inspection notes.</p>
        </div>
        <div className="rounded-2xl bg-white/5 p-3 text-forge-300">
          <TerminalSquare className="h-5 w-5" />
        </div>
      </div>

      <div className="mt-5 max-h-[280px] space-y-3 overflow-auto pr-1">
        {logs.map((log) => (
          <div key={log.id} className="rounded-2xl border border-white/5 bg-black/10 p-4">
            <div className="flex items-center gap-3">
              <span className={`status-dot ${levelColor[log.level]}`} />
              <span className="text-sm font-medium capitalize text-white">{log.level}</span>
              <span className="text-xs text-forge-500">
                {new Date(log.createdAt).toLocaleTimeString()}
              </span>
            </div>
            <p className="mt-2 text-sm leading-6 text-forge-300">{log.message}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

