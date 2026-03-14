import { invoke } from "@tauri-apps/api/core";
import type {
  ActivityLogEntry,
  BootstrapPayload,
  ProcessInspection,
  SaveProfileInput,
  SaveSettingsInput,
  TunnelDraftInput,
  TunnelRecord,
  UserProfile,
  AppSettings,
} from "../types/models";

export const api = {
  initialize: () => invoke<BootstrapPayload>("initialize_app"),
  saveProfile: (input: SaveProfileInput) =>
    invoke<UserProfile>("save_profile", { input }),
  loadLogs: () => invoke<ActivityLogEntry[]>("load_logs"),
  inspectPort: (port: number) =>
    invoke<ProcessInspection>("inspect_port", { port }),
  createTunnel: (draft: TunnelDraftInput) =>
    invoke<TunnelRecord>("create_tunnel", { draft }),
  listTunnels: () => invoke<TunnelRecord[]>("list_tunnels"),
  startTunnel: (tunnelId: string) =>
    invoke<TunnelRecord>("start_tunnel", { tunnelId }),
  stopTunnel: (tunnelId: string) =>
    invoke<TunnelRecord>("stop_tunnel", { tunnelId }),
  restartTunnel: (tunnelId: string) =>
    invoke<TunnelRecord>("restart_tunnel", { tunnelId }),
  deleteTunnel: (tunnelId: string) =>
    invoke<void>("delete_tunnel", { tunnelId }),
  updateProfile: (input: SaveProfileInput) =>
    invoke<UserProfile>("update_profile", { input }),
  updateSettings: (input: SaveSettingsInput) =>
    invoke<AppSettings>("update_settings", { input }),
};
