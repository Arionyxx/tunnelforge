export type RelayRegion = "Eu" | "Canada";
export type TunnelProtocol = "Tcp";
export type TunnelStatus = "Draft" | "Starting" | "Running" | "Stopped" | "Error";

export interface UserProfile {
  displayName: string;
  avatarDataUrl?: string | null;
}

export interface AppSettings {
  theme: "dark";
  startupBehavior: "manual";
  devMode: boolean;
  relayHost?: string | null;
  relayControlPort: number;
  relayPublicHost?: string | null;
  relayPublicPort: number;
}

export interface ProcessInspection {
  port: number;
  listening: boolean;
  pid?: number | null;
  processName?: string | null;
  executablePath?: string | null;
  appType?: string | null;
  summary: string;
}

export interface TunnelRuntimeStats {
  latencyMs?: number | null;
  bytesIn: number;
  bytesOut: number;
  uptimeSeconds: number;
}

export interface TunnelRecord {
  id: string;
  nickname?: string | null;
  protocol: TunnelProtocol;
  localPort: number;
  region: RelayRegion;
  providerKey: string;
  status: TunnelStatus;
  publicHostname?: string | null;
  publicPort?: number | null;
  createdAt: string;
  updatedAt: string;
  lastInspection?: ProcessInspection | null;
  runtimeStats: TunnelRuntimeStats;
  errorMessage?: string | null;
}

export interface TunnelDraftInput {
  nickname?: string | null;
  protocol: TunnelProtocol;
  localPort: number;
  region: RelayRegion;
  providerKey: "mock" | "azure-relay";
}

export interface ActivityLogEntry {
  id: string;
  createdAt: string;
  level: "info" | "success" | "warning" | "error";
  message: string;
}

export interface BootstrapPayload {
  profile?: UserProfile | null;
  settings: AppSettings;
  tunnels: TunnelRecord[];
  logs: ActivityLogEntry[];
}

export interface SaveProfileInput {
  displayName: string;
  avatarDataUrl?: string | null;
}

export interface SaveSettingsInput {
  relayHost?: string | null;
  relayControlPort: number;
  relayPublicHost?: string | null;
  relayPublicPort: number;
}
