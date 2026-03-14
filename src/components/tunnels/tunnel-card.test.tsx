import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TunnelCard } from "./tunnel-card";
import type { TunnelRecord } from "../../types/models";

const tunnel: TunnelRecord = {
  id: "test",
  nickname: "Weekend Host",
  protocol: "Tcp",
  localPort: 25565,
  region: "Eu",
  providerKey: "mock",
  status: "Running",
  publicHostname: "test.eu.mock.tunnelforge.app",
  publicPort: 25565,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  runtimeStats: {
    latencyMs: 42,
    bytesIn: 2048,
    bytesOut: 4096,
    uptimeSeconds: 800,
  },
  lastInspection: {
    port: 25565,
    listening: true,
    pid: 1234,
    processName: "javaw.exe",
    executablePath: "C:\\Java\\javaw.exe",
    appType: "Likely Minecraft Java",
    summary: "Java process listening on port 25565.",
  },
};

describe("TunnelCard", () => {
  it("exposes stop and restart actions for running tunnels", async () => {
    const onAction = vi.fn();
    render(<TunnelCard tunnel={tunnel} onAction={onAction} />);

    await userEvent.click(screen.getByRole("button", { name: /stop/i }));
    await userEvent.click(screen.getByRole("button", { name: /restart/i }));

    expect(onAction).toHaveBeenCalledWith("stop", tunnel.id);
    expect(onAction).toHaveBeenCalledWith("restart", tunnel.id);
  });
});
