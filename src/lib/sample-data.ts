import type { ActivityLogEntry, TunnelRecord } from "../types/models";

const now = new Date().toISOString();

export const sampleTunnels: TunnelRecord[] = [
  {
    id: "sample-java",
    nickname: "Modded LAN Night",
    protocol: "Tcp",
    localPort: 25565,
    region: "Eu",
    providerKey: "mock",
    status: "Running",
    publicHostname: "modded-night.eu.mock.tunnelforge.app",
    publicPort: 25565,
    createdAt: now,
    updatedAt: now,
    lastInspection: {
      port: 25565,
      listening: true,
      pid: 14824,
      processName: "javaw.exe",
      appType: "Likely Minecraft Java",
      executablePath: "C:\\Program Files\\Java\\bin\\javaw.exe",
      summary: "Java process listening on port 25565. Likely Minecraft Java or a modded launcher session.",
    },
    runtimeStats: {
      latencyMs: 34,
      bytesIn: 10485760,
      bytesOut: 15728640,
      uptimeSeconds: 8214,
    },
  },
  {
    id: "sample-vanilla",
    nickname: "Vanilla Snapshot Test",
    protocol: "Tcp",
    localPort: 25566,
    region: "Canada",
    providerKey: "mock",
    status: "Stopped",
    publicHostname: "snapshot-ca.mock.tunnelforge.app",
    publicPort: 25566,
    createdAt: now,
    updatedAt: now,
    lastInspection: {
      port: 25566,
      listening: false,
      pid: null,
      processName: null,
      appType: "Not listening",
      executablePath: null,
      summary: "No listening TCP process was found on port 25566.",
    },
    runtimeStats: {
      latencyMs: null,
      bytesIn: 0,
      bytesOut: 0,
      uptimeSeconds: 0,
    },
  },
];

export const sampleLogs: ActivityLogEntry[] = [
  {
    id: "sample-log-1",
    createdAt: now,
    level: "info",
    message: "TunnelForge is ready. Create your first tunnel or inspect the Minecraft default port.",
  },
  {
    id: "sample-log-2",
    createdAt: now,
    level: "warning",
    message: "Mock provider mode is active for MVP. Public endpoints are simulated and intended for UI/testing only.",
  },
];

