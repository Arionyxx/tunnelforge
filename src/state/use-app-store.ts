import { create } from "zustand";
import { api } from "../lib/tauri";
import { sampleLogs, sampleTunnels } from "../lib/sample-data";
import type {
  ActivityLogEntry,
  AppSettings,
  BootstrapPayload,
  ProcessInspection,
  SaveProfileInput,
  SaveSettingsInput,
  TunnelDraftInput,
  TunnelRecord,
  UserProfile,
} from "../types/models";

type Toast = {
  id: string;
  title: string;
  description?: string;
  variant?: "success" | "error" | "info";
};

type AppState = {
  ready: boolean;
  bootstrapping: boolean;
  savingProfile: boolean;
  profile?: UserProfile | null;
  settings?: AppSettings;
  tunnels: TunnelRecord[];
  logs: ActivityLogEntry[];
  toasts: Toast[];
  inspectCache: Record<number, ProcessInspection>;
  initialize: () => Promise<void>;
  saveProfile: (input: SaveProfileInput) => Promise<void>;
  inspectPort: (port: number) => Promise<ProcessInspection>;
  createTunnel: (draft: TunnelDraftInput) => Promise<void>;
  tunnelAction: (action: "start" | "stop" | "restart" | "delete", tunnelId: string) => Promise<void>;
  updateProfile: (input: SaveProfileInput) => Promise<void>;
  updateSettings: (input: SaveSettingsInput) => Promise<void>;
  dismissToast: (id: string) => void;
  addToast: (toast: Omit<Toast, "id">) => void;
};

function withSamples(payload: BootstrapPayload): BootstrapPayload {
  return {
    ...payload,
    tunnels: payload.tunnels.length > 0 ? payload.tunnels : [],
    logs: payload.logs.length > 0 ? payload.logs : sampleLogs,
  };
}

function makeToast(title: string, description?: string, variant: Toast["variant"] = "info"): Toast {
  return {
    id: crypto.randomUUID(),
    title,
    description,
    variant,
  };
}

export const useAppStore = create<AppState>((set, get) => ({
  ready: false,
  bootstrapping: true,
  savingProfile: false,
  profile: null,
  settings: undefined,
  tunnels: [],
  logs: [],
  toasts: [],
  inspectCache: {},
  initialize: async () => {
    try {
      const payload = withSamples(await api.initialize());
      set({
        ready: true,
        bootstrapping: false,
        profile: payload.profile,
        settings: payload.settings,
        tunnels: payload.tunnels,
        logs: payload.logs,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Failed to initialize TunnelForge.";
      set({
        ready: true,
        bootstrapping: false,
        tunnels: sampleTunnels,
        logs: sampleLogs,
        toasts: [makeToast("Bootstrapped in fallback mode", message, "error")],
      });
    }
  },
  saveProfile: async (input) => {
    set({ savingProfile: true });
    try {
      const profile = await api.saveProfile(input);
      set((state) => ({
        savingProfile: false,
        profile,
        toasts: [...state.toasts, makeToast("Profile saved", "TunnelForge is ready.", "success")],
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to save profile.";
      set((state) => ({
        savingProfile: false,
        toasts: [...state.toasts, makeToast("Profile save failed", message, "error")],
      }));
      throw error;
    }
  },
  inspectPort: async (port) => {
    const inspection = await api.inspectPort(port);
    set((state) => ({
      inspectCache: {
        ...state.inspectCache,
        [port]: inspection,
      },
    }));
    return inspection;
  },
  createTunnel: async (draft) => {
    try {
      const tunnel = await api.createTunnel(draft);
      const logs = await api.loadLogs();
      set((state) => ({
        tunnels: [tunnel, ...state.tunnels],
        logs,
        toasts: [...state.toasts, makeToast("Tunnel created", `${tunnel.nickname ?? "Tunnel"} is ready.`, "success")],
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Tunnel creation failed.";
      set((state) => ({
        toasts: [...state.toasts, makeToast("Tunnel creation failed", message, "error")],
      }));
      throw error;
    }
  },
  tunnelAction: async (action, tunnelId) => {
    try {
      if (action === "delete") {
        await api.deleteTunnel(tunnelId);
      } else {
        const method =
          action === "start"
            ? api.startTunnel
            : action === "stop"
              ? api.stopTunnel
              : api.restartTunnel;
        const updated = await method(tunnelId);
        set((state) => ({
          tunnels: state.tunnels.map((tunnel) => (tunnel.id === tunnelId ? updated : tunnel)),
        }));
      }

      if (action === "delete") {
        set((state) => ({
          tunnels: state.tunnels.filter((tunnel) => tunnel.id !== tunnelId),
        }));
      }

      const logs = await api.loadLogs();
      set((state) => ({
        logs,
        toasts: [...state.toasts, makeToast(`Tunnel ${action}ed`, "State updated successfully.", "success")],
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : `Tunnel ${action} failed.`;
      set((state) => ({
        toasts: [...state.toasts, makeToast(`Tunnel ${action} failed`, message, "error")],
      }));
    }
  },
  updateProfile: async (input) => {
    try {
      const profile = await api.updateProfile(input);
      set((state) => ({
        profile,
        toasts: [...state.toasts, makeToast("Profile updated", "Settings were saved locally.", "success")],
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update profile.";
      set((state) => ({
        toasts: [...state.toasts, makeToast("Update failed", message, "error")],
      }));
      throw error;
    }
  },
  updateSettings: async (input) => {
    try {
      const settings = await api.updateSettings(input);
      set((state) => ({
        settings,
        toasts: [
          ...state.toasts,
          makeToast("Relay settings updated", "Experimental relay configuration saved locally.", "success"),
        ],
      }));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to update settings.";
      set((state) => ({
        toasts: [...state.toasts, makeToast("Settings update failed", message, "error")],
      }));
      throw error;
    }
  },
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
  addToast: (toast) => set((state) => ({ toasts: [...state.toasts, makeToast(toast.title, toast.description, toast.variant)] })),
}));
