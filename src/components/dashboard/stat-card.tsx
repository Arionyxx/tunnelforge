import type { ReactNode } from "react";

export function StatCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: ReactNode;
}) {
  return (
    <div className="glass-panel rounded-[1.75rem] p-5">
      <div className="flex items-center justify-between">
        <div className="text-sm text-forge-400">{label}</div>
        <div className="rounded-2xl bg-white/5 p-2 text-forge-300">{icon}</div>
      </div>
      <div className="mt-5 text-3xl font-semibold text-white">{value}</div>
      <div className="mt-2 text-sm text-forge-400">{detail}</div>
    </div>
  );
}

