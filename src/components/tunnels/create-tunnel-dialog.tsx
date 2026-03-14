import * as Dialog from "@radix-ui/react-dialog";
import * as Select from "@radix-ui/react-select";
import { Check, ChevronsUpDown, Cpu, LoaderCircle, Plus, RefreshCcw, ServerCog, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "../ui/button";
import { useAppStore } from "../../state/use-app-store";
import type { ProcessInspection, RelayRegion } from "../../types/models";

const regions: RelayRegion[] = ["Eu", "Canada"];

export function CreateTunnelDialog() {
  const createTunnel = useAppStore((state) => state.createTunnel);
  const inspectPort = useAppStore((state) => state.inspectPort);
  const cachedInspections = useAppStore((state) => state.inspectCache);
  const settings = useAppStore((state) => state.settings);
  const [open, setOpen] = useState(false);
  const [nickname, setNickname] = useState("");
  const [localPort, setLocalPort] = useState("25565");
  const [region, setRegion] = useState<RelayRegion>("Eu");
  const [providerKey, setProviderKey] = useState<"mock" | "azure-relay">("mock");
  const [inspection, setInspection] = useState<ProcessInspection | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedPort = useMemo(() => Number(localPort), [localPort]);

  useEffect(() => {
    if (open) {
      setProviderKey(settings?.relayHost ? "azure-relay" : "mock");
    }
  }, [open, settings?.relayHost]);

  useEffect(() => {
    if (!open || !Number.isInteger(parsedPort) || parsedPort <= 0) return;
    const timer = window.setTimeout(async () => {
      try {
        setInspection(await inspectPort(parsedPort));
      } catch {
        // Keep the form usable even if inspection fails.
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [inspectPort, open, parsedPort]);

  useEffect(() => {
    if (Number.isInteger(parsedPort) && cachedInspections[parsedPort]) {
      setInspection(cachedInspections[parsedPort]);
    }
  }, [cachedInspections, parsedPort]);

  async function refreshInspection() {
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      setError("Enter a valid TCP port between 1 and 65535.");
      return;
    }
    setError(null);
    setInspection(await inspectPort(parsedPort));
  }

  async function handleCreate() {
    if (!Number.isInteger(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      setError("Enter a valid TCP port between 1 and 65535.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      if (providerKey === "azure-relay" && !settings?.relayHost) {
        setError("Configure the experimental relay host in Settings before using the Azure relay provider.");
        setBusy(false);
        return;
      }
      await createTunnel({
        nickname: nickname || null,
        localPort: parsedPort,
        protocol: "Tcp",
        region,
        providerKey,
      });
      setOpen(false);
      setNickname("");
      setLocalPort("25565");
      setRegion("Eu");
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Unable to create tunnel.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button>
          <Plus className="h-4 w-4" />
          Create tunnel
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" />
        <Dialog.Content className="glass-panel fixed left-1/2 top-1/2 z-50 w-[min(720px,92vw)] -translate-x-1/2 -translate-y-1/2 rounded-[2rem] p-7">
          <div className="flex items-start justify-between">
            <div>
              <Dialog.Title className="text-2xl font-semibold text-white">Create tunnel</Dialog.Title>
              <Dialog.Description className="mt-2 text-sm text-forge-400">
                Start with a TCP tunnel tuned for Minecraft LAN and server sharing. More protocols can slot into this model later.
              </Dialog.Description>
            </div>
            <Dialog.Close className="rounded-2xl p-2 text-forge-400 hover:bg-white/5 hover:text-white">
              <X className="h-4 w-4" />
            </Dialog.Close>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-forge-300">Tunnel nickname</span>
              <input
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                placeholder="Weekend survival server"
                className="w-full rounded-2xl border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-forge-500"
              />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-forge-300">Protocol</span>
              <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white">
                TCP / Minecraft preset
              </div>
            </label>
            <div className="md:col-span-2">
              <span className="mb-2 block text-sm font-medium text-forge-300">Provider</span>
              <div className="grid gap-3 md:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setProviderKey("mock")}
                  className={`rounded-[1.5rem] border p-4 text-left transition ${
                    providerKey === "mock"
                      ? "border-forge-accent/40 bg-forge-accent/10"
                      : "border-white/10 bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <div className="flex items-center gap-2 text-white">
                    <ServerCog className="h-4 w-4 text-forge-accent" />
                    Mock provider
                  </div>
                  <p className="mt-2 text-sm leading-6 text-forge-400">
                    Great for UI testing. Simulated public endpoint, no actual internet relay.
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setProviderKey("azure-relay")}
                  className={`rounded-[1.5rem] border p-4 text-left transition ${
                    providerKey === "azure-relay"
                      ? "border-forge-blue/40 bg-forge-blue/10"
                      : "border-white/10 bg-white/5 hover:bg-white/10"
                  }`}
                >
                  <div className="flex items-center gap-2 text-white">
                    <ServerCog className="h-4 w-4 text-forge-blue" />
                    Experimental Azure relay
                  </div>
                  <p className="mt-2 text-sm leading-6 text-forge-400">
                    Uses your configured VM IP and relay ports. No domain required for this proof of concept.
                  </p>
                </button>
              </div>
            </div>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-forge-300">Local port</span>
              <input
                value={localPort}
                onChange={(event) => setLocalPort(event.target.value.replace(/[^\d]/g, ""))}
                placeholder="25565"
                className="w-full rounded-2xl border-white/10 bg-white/5 px-4 py-3 text-white placeholder:text-forge-500"
              />
            </label>
            <div>
              <span className="mb-2 block text-sm font-medium text-forge-300">Relay region</span>
              <Select.Root value={region} onValueChange={(value) => setRegion(value as RelayRegion)}>
                <Select.Trigger className="flex w-full items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white">
                  <Select.Value />
                  <Select.Icon>
                    <ChevronsUpDown className="h-4 w-4 text-forge-400" />
                  </Select.Icon>
                </Select.Trigger>
                <Select.Portal>
                  <Select.Content className="glass-panel z-50 rounded-2xl p-2">
                    <Select.Viewport>
                      {regions.map((option) => (
                        <Select.Item
                          key={option}
                          value={option}
                          className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm text-forge-200 outline-none hover:bg-white/5"
                        >
                          <Select.ItemText>{option}</Select.ItemText>
                          <Select.ItemIndicator>
                            <Check className="h-4 w-4" />
                          </Select.ItemIndicator>
                        </Select.Item>
                      ))}
                    </Select.Viewport>
                  </Select.Content>
                </Select.Portal>
              </Select.Root>
            </div>
          </div>

          {providerKey === "azure-relay" ? (
            <div className="mt-4 rounded-[1.75rem] border border-forge-blue/20 bg-forge-blue/10 p-4 text-sm text-forge-200">
              Relay target: {settings?.relayHost || "not configured"}:{settings?.relayControlPort ?? 40000}
              <br />
              Public join endpoint: {(settings?.relayPublicHost || settings?.relayHost || "not configured")}
              :{settings?.relayPublicPort ?? 25565}
            </div>
          ) : null}

          <div className="mt-6 rounded-[1.75rem] border border-white/10 bg-black/10 p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h4 className="text-base font-semibold text-white">Port inspection</h4>
                <p className="mt-1 text-sm text-forge-400">
                  Windows process inspection checks if something is listening and labels Java/Minecraft cases.
                </p>
              </div>
              <Button variant="secondary" onClick={refreshInspection}>
                <RefreshCcw className="h-4 w-4" />
                Refresh
              </Button>
            </div>

            <div className="mt-4 rounded-2xl border border-white/5 bg-white/5 p-4">
              {inspection ? (
                <div className="space-y-3 text-sm">
                  <div className="flex items-center gap-3 text-white">
                    <Cpu className="h-4 w-4 text-forge-accent" />
                    <span>{inspection.summary}</span>
                  </div>
                  <div className="grid gap-3 md:grid-cols-3">
                    <div className="rounded-2xl bg-black/10 p-3">
                      <div className="text-xs uppercase tracking-[0.18em] text-forge-500">Listening</div>
                      <div className="mt-2 font-medium text-white">{inspection.listening ? "Yes" : "No"}</div>
                    </div>
                    <div className="rounded-2xl bg-black/10 p-3">
                      <div className="text-xs uppercase tracking-[0.18em] text-forge-500">PID</div>
                      <div className="mt-2 font-medium text-white">{inspection.pid ?? "--"}</div>
                    </div>
                    <div className="rounded-2xl bg-black/10 p-3">
                      <div className="text-xs uppercase tracking-[0.18em] text-forge-500">Process</div>
                      <div className="mt-2 font-medium text-white">{inspection.processName ?? "--"}</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-sm text-forge-400">
                  Enter a port to inspect. 25565 is a good starting point for Minecraft Java.
                </div>
              )}
            </div>
          </div>

          {error ? <p className="mt-4 text-sm text-forge-rose">{error}</p> : null}

          <div className="mt-6 flex justify-end gap-3">
            <Dialog.Close asChild>
              <Button variant="ghost">Cancel</Button>
            </Dialog.Close>
            <Button onClick={handleCreate} disabled={busy}>
              {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              {providerKey === "azure-relay" ? "Create Azure relay tunnel" : "Start with mock provider"}
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
