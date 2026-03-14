mod inspection;
mod models;
mod persistence;
mod relay_client;
mod tunnel;

use anyhow::{Context, Result};
use chrono::Utc;
use models::{
    ActivityLogEntry, AppSettings, BootstrapPayload, LogLevel, SaveProfileInput, SaveSettingsInput,
    TunnelDraft, TunnelRecord, TunnelStatus, UserProfile, UserProfileDto,
};
use persistence::{
    load_logs as load_stored_logs, load_profile_dto, load_tunnels, read_json, save_avatar,
    write_json, AppPaths,
};
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};
use tunnel::{refresh_runtime, MockTunnelProvider, TunnelProvider};
use uuid::Uuid;

pub struct AppState {
    paths: AppPaths,
    provider: MockTunnelProvider,
    state: Mutex<RuntimeState>,
    relay_agents: relay_client::RelayAgentRegistry,
}

struct RuntimeState {
    profile: Option<UserProfile>,
    settings: AppSettings,
    tunnels: Vec<TunnelRecord>,
    logs: Vec<ActivityLogEntry>,
}

impl RuntimeState {
    fn profile_dto(&self, paths: &AppPaths) -> Result<Option<UserProfileDto>> {
        self.profile
            .clone()
            .map(|profile| load_profile_dto(paths, profile))
            .transpose()
    }
}

fn now_iso() -> String {
    Utc::now().to_rfc3339()
}

fn is_relay_provider(provider_key: &str) -> bool {
    provider_key == "relay" || provider_key == "azure-relay"
}

fn push_log(runtime: &mut RuntimeState, level: LogLevel, message: impl Into<String>) {
    runtime.logs.insert(
        0,
        ActivityLogEntry {
            id: Uuid::new_v4().to_string(),
            created_at: now_iso(),
            level,
            message: message.into(),
        },
    );
    runtime.logs.truncate(60);
}

impl AppState {
    fn new(app: &AppHandle) -> Result<Self> {
        let root = app
            .path()
            .app_data_dir()
            .context("failed to resolve app data directory")?;
        let paths = AppPaths::new(root)?;
        let profile = read_json(&paths.profile_path)?;
        let settings = read_json(&paths.settings_path)?.unwrap_or_default();
        let mut tunnels = load_tunnels(&paths)?;
        tunnels.iter_mut().for_each(refresh_runtime);
        let mut logs = load_stored_logs(&paths)?;

        if logs.is_empty() {
            logs.push(ActivityLogEntry {
                id: Uuid::new_v4().to_string(),
                created_at: now_iso(),
                level: LogLevel::Info,
                message: "TunnelForge initialized in mock-provider MVP mode.".into(),
            });
        }

        Ok(Self {
            paths,
            provider: MockTunnelProvider,
            state: Mutex::new(RuntimeState {
                profile,
                settings,
                tunnels,
                logs,
            }),
            relay_agents: relay_client::RelayAgentRegistry::default(),
        })
    }
}

#[tauri::command]
fn initialize_app(state: State<'_, AppState>) -> Result<BootstrapPayload, String> {
    let runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
    Ok(BootstrapPayload {
        profile: runtime.profile_dto(&state.paths).map_err(err_to_string)?,
        settings: runtime.settings.clone(),
        tunnels: runtime.tunnels.clone(),
        logs: runtime.logs.clone(),
    })
}

#[tauri::command]
fn save_profile(input: SaveProfileInput, state: State<'_, AppState>) -> Result<UserProfileDto, String> {
    persist_profile(input, state, true)
}

#[tauri::command]
fn update_profile(input: SaveProfileInput, state: State<'_, AppState>) -> Result<UserProfileDto, String> {
    persist_profile(input, state, false)
}

#[tauri::command]
fn update_settings(input: SaveSettingsInput, state: State<'_, AppState>) -> Result<AppSettings, String> {
    let mut runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
    if input.relay_control_port == 0 || input.relay_public_port == 0 {
        return Err("Relay ports must be between 1 and 65535.".into());
    }

    runtime.settings.relay_host = input
        .relay_host
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());
    runtime.settings.relay_public_host = input
        .relay_public_host
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());
    runtime.settings.relay_control_port = input.relay_control_port;
    runtime.settings.relay_public_port = input.relay_public_port;
    write_json(&state.paths.settings_path, &runtime.settings).map_err(err_to_string)?;
    push_log(
        &mut runtime,
        LogLevel::Success,
        "Experimental relay settings updated.",
    );
    write_json(&state.paths.logs_path, &runtime.logs).map_err(err_to_string)?;
    Ok(runtime.settings.clone())
}

fn persist_profile(
    input: SaveProfileInput,
    state: State<'_, AppState>,
    first_run: bool,
) -> Result<UserProfileDto, String> {
    let mut runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
    let display_name = input.display_name.trim();
    if display_name.is_empty() {
        return Err("Display name is required.".into());
    }

    let avatar_file_name = match input.avatar_data_url.as_deref() {
        Some(data_url) => save_avatar(&state.paths, data_url).map_err(err_to_string)?,
        None => runtime.profile.as_ref().and_then(|profile| profile.avatar_file_name.clone()),
    };

    let profile = UserProfile {
        display_name: display_name.into(),
        avatar_file_name,
    };

    write_json(&state.paths.profile_path, &profile).map_err(err_to_string)?;
    runtime.profile = Some(profile.clone());
    push_log(
        &mut runtime,
        LogLevel::Success,
        if first_run {
            format!("Profile created for {display_name}.")
        } else {
            format!("Profile updated for {display_name}.")
        },
    );
    write_json(&state.paths.logs_path, &runtime.logs).map_err(err_to_string)?;
    load_profile_dto(&state.paths, profile).map_err(err_to_string)
}

#[tauri::command]
fn inspect_port(port: u16, state: State<'_, AppState>) -> Result<models::ProcessInspection, String> {
    if port == 0 {
        return Err("Port must be between 1 and 65535.".into());
    }
    let inspection = inspection::inspect_port(port).map_err(err_to_string)?;
    let mut runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
    push_log(
        &mut runtime,
        if inspection.listening {
            LogLevel::Info
        } else {
            LogLevel::Warning
        },
        inspection.summary.clone(),
    );
    write_json(&state.paths.logs_path, &runtime.logs).map_err(err_to_string)?;
    Ok(inspection)
}

#[tauri::command]
fn load_logs(state: State<'_, AppState>) -> Result<Vec<ActivityLogEntry>, String> {
    let runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
    Ok(runtime.logs.clone())
}

#[tauri::command]
fn list_tunnels(state: State<'_, AppState>) -> Result<Vec<TunnelRecord>, String> {
    let mut runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
    runtime.tunnels.iter_mut().for_each(refresh_runtime);
    write_json(&state.paths.tunnels_path, &runtime.tunnels).map_err(err_to_string)?;
    Ok(runtime.tunnels.clone())
}

#[tauri::command]
fn create_tunnel(draft: TunnelDraft, state: State<'_, AppState>) -> Result<TunnelRecord, String> {
    let inspection = inspection::inspect_port(draft.local_port).ok();
    let mut tunnel = if is_relay_provider(&draft.provider_key) {
        let settings = {
            let runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
            runtime.settings.clone()
        };
        create_relay_tunnel(&draft, inspection.clone(), settings)?
    } else {
        state
            .provider
            .create(draft.clone(), inspection)
            .map_err(err_to_string)?
    };

    if let Some(last_inspection) = tunnel.last_inspection.clone() {
        if !last_inspection.listening {
            tunnel.error_message = Some("No listener was detected on that port yet.".into());
        }
    }

    let mut runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
    runtime.tunnels.insert(0, tunnel.clone());
    push_log(
        &mut runtime,
        LogLevel::Success,
        format!(
            "Tunnel created for local port {} in {:?} via {} provider.",
            tunnel.local_port, tunnel.region, tunnel.provider_key
        ),
    );
    persist_runtime(&state, &runtime)?;
    Ok(tunnel)
}

#[tauri::command]
async fn start_tunnel(tunnel_id: String, state: State<'_, AppState>) -> Result<TunnelRecord, String> {
    let maybe_tunnel = {
        let runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
        runtime.tunnels.iter().find(|tunnel| tunnel.id == tunnel_id).cloned()
    };
    let tunnel = maybe_tunnel.ok_or_else(|| "Tunnel not found.".to_string())?;
    if is_relay_provider(&tunnel.provider_key) {
        start_relay_tunnel(&state, tunnel).await
    } else {
        mutate_tunnel(&state, &tunnel_id, |provider, tunnel| provider.start(tunnel), "started")
    }
}

#[tauri::command]
async fn stop_tunnel(tunnel_id: String, state: State<'_, AppState>) -> Result<TunnelRecord, String> {
    let maybe_tunnel = {
        let runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
        runtime.tunnels.iter().find(|tunnel| tunnel.id == tunnel_id).cloned()
    };
    let tunnel = maybe_tunnel.ok_or_else(|| "Tunnel not found.".to_string())?;
    if is_relay_provider(&tunnel.provider_key) {
        stop_relay_tunnel(&state, &tunnel.id)
    } else {
        mutate_tunnel(&state, &tunnel_id, |provider, tunnel| provider.stop(tunnel), "stopped")
    }
}

#[tauri::command]
async fn restart_tunnel(tunnel_id: String, state: State<'_, AppState>) -> Result<TunnelRecord, String> {
    let maybe_tunnel = {
        let runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
        runtime.tunnels.iter().find(|tunnel| tunnel.id == tunnel_id).cloned()
    };
    let tunnel = maybe_tunnel.ok_or_else(|| "Tunnel not found.".to_string())?;
    if is_relay_provider(&tunnel.provider_key) {
        let _ = stop_relay_tunnel(&state, &tunnel.id)?;
        start_relay_tunnel(&state, tunnel).await
    } else {
        mutate_tunnel(&state, &tunnel_id, |provider, tunnel| provider.restart(tunnel), "restarted")
    }
}

fn mutate_tunnel<F>(
    state: &State<'_, AppState>,
    tunnel_id: &str,
    mutation: F,
    verb: &str,
) -> Result<TunnelRecord, String>
where
    F: Fn(&MockTunnelProvider, &TunnelRecord) -> Result<TunnelRecord>,
{
    let mut runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
    let index = runtime
        .tunnels
        .iter()
        .position(|tunnel| tunnel.id == tunnel_id)
        .ok_or_else(|| "Tunnel not found.".to_string())?;
    let current = runtime.tunnels[index].clone();
    let updated = mutation(&state.provider, &current).map_err(err_to_string)?;
    runtime.tunnels[index] = updated.clone();
    push_log(
        &mut runtime,
        LogLevel::Success,
        format!("Tunnel {} {}.", updated.nickname.clone().unwrap_or(updated.id.clone()), verb),
    );
    persist_runtime(state, &runtime)?;
    Ok(updated)
}

#[tauri::command]
fn delete_tunnel(tunnel_id: String, state: State<'_, AppState>) -> Result<(), String> {
    if let Some(mut handle) = state
        .relay_agents
        .handles
        .lock()
        .map_err(|_| "relay agent lock poisoned".to_string())?
        .remove(&tunnel_id)
    {
        if let Some(stop_tx) = handle.stop_tx.take() {
            let _ = stop_tx.send(());
        }
        handle.join.abort();
    }
    let mut runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
    let original_len = runtime.tunnels.len();
    runtime.tunnels.retain(|tunnel| tunnel.id != tunnel_id);
    if runtime.tunnels.len() == original_len {
        return Err("Tunnel not found.".into());
    }
    push_log(&mut runtime, LogLevel::Warning, "Tunnel deleted.");
    persist_runtime(&state, &runtime)?;
    Ok(())
}

fn create_relay_tunnel(
    draft: &TunnelDraft,
    inspection: Option<models::ProcessInspection>,
    settings: AppSettings,
) -> Result<TunnelRecord, String> {
    if settings.relay_host.as_deref().unwrap_or("").trim().is_empty() {
        return Err("Configure the TunnelForge Relay host in Settings before creating this tunnel.".into());
    }

    let now = now_iso();
    Ok(TunnelRecord {
        id: Uuid::new_v4().to_string(),
        nickname: draft.nickname.clone(),
        protocol: draft.protocol.clone(),
        local_port: draft.local_port,
        region: draft.region.clone(),
        provider_key: "relay".into(),
        status: TunnelStatus::Stopped,
        public_hostname: settings.relay_public_host.or(settings.relay_host),
        public_port: Some(settings.relay_public_port),
        created_at: now.clone(),
        updated_at: now,
        last_started_at: None,
        last_inspection: inspection,
        runtime_stats: Default::default(),
        error_message: None,
    })
}

async fn start_relay_tunnel(state: &State<'_, AppState>, tunnel: TunnelRecord) -> Result<TunnelRecord, String> {
    let settings = {
        let runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
        runtime.settings.clone()
    };
    let profile_name = {
        let runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
        runtime
            .profile
            .as_ref()
            .map(|profile| profile.display_name.clone())
            .unwrap_or_else(|| "TunnelForge".into())
    };

    let handle = relay_client::start_agent(
        tunnel.id.clone(),
        profile_name,
        tunnel.local_port,
        settings.clone(),
    )
    .await
    .map_err(|error| {
        let message = format!("Relay start failed: {error}");
        eprintln!("start_relay_tunnel failed: {error:#}");
        if let Ok(mut runtime) = state.state.lock() {
            push_log(&mut runtime, LogLevel::Error, message.clone());
            let _ = write_json(&state.paths.logs_path, &runtime.logs);
        }
        message
    })?;

    if let Some(mut existing) = state
        .relay_agents
        .handles
        .lock()
        .map_err(|_| "relay agent lock poisoned".to_string())?
        .insert(tunnel.id.clone(), handle)
    {
        if let Some(stop_tx) = existing.stop_tx.take() {
            let _ = stop_tx.send(());
        }
        existing.join.abort();
    }

    let mut runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
    let tunnel_ref = runtime
        .tunnels
        .iter_mut()
        .find(|entry| entry.id == tunnel.id)
        .ok_or_else(|| "Tunnel not found.".to_string())?;
    tunnel_ref.provider_key = "relay".into();
    tunnel_ref.status = TunnelStatus::Running;
    tunnel_ref.error_message = None;
    tunnel_ref.public_hostname = settings.relay_public_host.or(settings.relay_host);
    tunnel_ref.public_port = Some(settings.relay_public_port);
    tunnel_ref.last_started_at = Some(now_iso());
    tunnel_ref.updated_at = now_iso();
    refresh_runtime(tunnel_ref);
    let updated = tunnel_ref.clone();
    push_log(
        &mut runtime,
        LogLevel::Success,
        format!(
            "TunnelForge Relay started. Public endpoint: {}:{}",
            updated.public_hostname.clone().unwrap_or_else(|| "unknown-host".into()),
            updated.public_port.unwrap_or_default()
        ),
    );
    persist_runtime(state, &runtime)?;
    Ok(updated)
}

fn stop_relay_tunnel(state: &State<'_, AppState>, tunnel_id: &str) -> Result<TunnelRecord, String> {
    if let Some(mut handle) = state
        .relay_agents
        .handles
        .lock()
        .map_err(|_| "relay agent lock poisoned".to_string())?
        .remove(tunnel_id)
    {
        if let Some(stop_tx) = handle.stop_tx.take() {
            let _ = stop_tx.send(());
        }
        handle.join.abort();
    }

    let mut runtime = state.state.lock().map_err(|_| "state lock poisoned".to_string())?;
    let tunnel_ref = runtime
        .tunnels
        .iter_mut()
        .find(|entry| entry.id == tunnel_id)
        .ok_or_else(|| "Tunnel not found.".to_string())?;
    tunnel_ref.status = TunnelStatus::Stopped;
    tunnel_ref.updated_at = now_iso();
    tunnel_ref.runtime_stats.latency_ms = None;
    let updated = tunnel_ref.clone();
    push_log(
        &mut runtime,
        LogLevel::Warning,
        format!(
            "TunnelForge Relay stopped for {}.",
            updated.nickname.clone().unwrap_or(updated.id.clone())
        ),
    );
    persist_runtime(state, &runtime)?;
    Ok(updated)
}

fn persist_runtime(state: &State<'_, AppState>, runtime: &RuntimeState) -> Result<(), String> {
    write_json(&state.paths.tunnels_path, &runtime.tunnels).map_err(err_to_string)?;
    write_json(&state.paths.logs_path, &runtime.logs).map_err(err_to_string)?;
    Ok(())
}

fn err_to_string(error: impl std::fmt::Display) -> String {
    error.to_string()
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let state = AppState::new(app.handle())?;
            app.manage(state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            initialize_app,
            save_profile,
            update_profile,
            update_settings,
            inspect_port,
            load_logs,
            list_tunnels,
            create_tunnel,
            start_tunnel,
            stop_tunnel,
            restart_tunnel,
            delete_tunnel
        ])
        .run(tauri::generate_context!())
        .expect("error while running TunnelForge");
}
