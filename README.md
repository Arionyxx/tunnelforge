# TunnelForge

TunnelForge is a Windows-first Tauri desktop MVP for game/server tunneling with a premium dark UI and a local-first workflow. The first target is Minecraft LAN and home server sharing for users who cannot port forward.

## Stack choice

- `Tauri v2`
- `Rust`
- `React + TypeScript + Vite`
- `Tailwind CSS`
- `Radix UI primitives`
- `Zustand`

This stack is the best fit here because it keeps the desktop app lightweight and native-feeling, uses Rust for OS/process inspection and persistence, and still gives us a fast modern UI workflow with clean cross-platform packaging options later.

## What is implemented

- Polished desktop UI with:
  - splash/loading state
  - onboarding/profile setup
  - dashboard
  - create tunnel dialog
  - settings panel
- Local profile persistence:
  - display name
  - optional avatar import from local machine
  - avatar stored in app-local data storage and rendered as a circular image
- Local settings/tunnel/log storage in the Tauri app data directory
- Windows-first TCP port inspection using `netstat` plus process lookup through `sysinfo`
- Best-effort Java and Minecraft-friendly process classification
- Tunnel domain models and provider abstraction
- Working `MockTunnelProvider` for MVP lifecycle:
  - create
  - start
  - stop
  - restart
  - delete
- Experimental real relay path:
  - separate Azure/VPS relay server binary in `relay-server`
  - shared framed TCP protocol in `relay-protocol`
  - desktop relay agent/provider in the Tauri backend for proof-of-concept public forwarding
- Simulated endpoint, latency, uptime, and traffic stats for the mock provider
- Toast notifications, empty states, and seeded preview content for a fuller dashboard
- Rust unit tests for inspection heuristics and provider lifecycle
- Frontend tests for onboarding validation and tunnel-card actions

## What is placeholder

- The relay/tunnel backend is not production-ready.
- Public endpoints from the mock provider are simulated for UX and architecture testing only.
- The experimental Azure relay path is a single-relay proof of concept, not a secure multi-tenant production network.
- No auth, rate limiting, encryption layer, or robust multi-user isolation is implemented in the relay PoC.
- No hosted relay infrastructure, NAT traversal, or secure transport is implemented yet.
- Theme switching and startup behavior are present as placeholders only.

## Architecture

### Desktop client

- `src/app` contains app bootstrapping and top-level screen routing.
- `src/components` contains modular UI sections for onboarding, dashboard, tunnels, settings, and shared UI primitives.
- `src/state/use-app-store.ts` is the central Zustand store coordinating Tauri commands and frontend state.
- `src/lib/tauri.ts` defines the command bridge to Rust.

### Rust backend

- `src-tauri/src/models.rs` defines the DTOs and persisted domain models.
- `src-tauri/src/inspection.rs` handles Windows port/process inspection and Minecraft-aware classification.
- `src-tauri/src/persistence.rs` manages app-local JSON data and avatar import/storage.
- `src-tauri/src/tunnel.rs` contains the provider abstraction and mock provider implementation.
- `src-tauri/src/relay_client.rs` contains the experimental outbound relay agent used by the desktop app.
- `src-tauri/src/lib.rs` wires stateful commands and persistence into the Tauri runtime.
- `relay-server/src/main.rs` is the small public relay binary intended for a single Azure/VPS node.
- `relay-protocol/src/lib.rs` defines the binary-framed control protocol shared by client and server.

## Run locally

1. Install frontend dependencies:

```bash
npm install
```

2. Start the desktop app in development mode:

```bash
npm run tauri:dev
```

3. Run the web/frontend tests:

```bash
npm run test
```

4. Run Rust checks/tests:

```bash
cargo test --manifest-path src-tauri/Cargo.toml
```

## Run the experimental relay server on Azure/VPS

Build the relay server:

```bash
cargo build --release --manifest-path relay-server/Cargo.toml
```

Run it on the VM with your public IP exposed as the join host:

```bash
TUNNELFORGE_PUBLIC_HOST=52.157.242.192 \
TUNNELFORGE_CONTROL_PORT=40000 \
TUNNELFORGE_PUBLIC_PORT=25565 \
./target/release/tunnelforge-relay-server
```

Open both ports on the VM and cloud firewall:

- `40000/tcp` for the desktop control/agent connection
- `25565/tcp` for public Minecraft player traffic

Then inside the TunnelForge desktop app Settings page, fill in:

- Relay host/IP: your VM IP, e.g. `52.157.242.192`
- Control port: `40000`
- Public host shown to friends: same VM IP for now
- Public Minecraft port: `25565`

After that, create a tunnel with the `Experimental Azure relay` provider and start it from the dashboard.

## Notes on Windows process detection

- Port inspection currently targets TCP listeners and is tuned for Windows.
- Java processes are labeled more helpfully when the process/path/port suggests Minecraft, including common launcher/modded patterns such as Java/CurseForge-style launches.
- The implementation is best-effort and should not be treated as guaranteed game detection.
- A custom domain is optional for the relay PoC; the VM public IP works for testing.

## Next steps toward a real relay backend

- Introduce a real provider implementation alongside the mock provider rather than replacing the abstraction.
- Build a hosted relay control plane and relay node service.
- Add tunnel authentication, relay reservation, heartbeat, and endpoint assignment.
- Implement actual TCP forwarding and transport security.
- Add region health probing and live latency checks.
- Expand presets beyond Minecraft and TCP.
