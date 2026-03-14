use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserProfile {
    pub display_name: String,
    pub avatar_file_name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UserProfileDto {
    pub display_name: String,
    pub avatar_data_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveProfileInput {
    pub display_name: String,
    pub avatar_data_url: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub theme: String,
    pub startup_behavior: String,
    pub dev_mode: bool,
    pub relay_host: Option<String>,
    pub relay_control_port: u16,
    pub relay_public_host: Option<String>,
    pub relay_public_port: u16,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            theme: "dark".into(),
            startup_behavior: "manual".into(),
            dev_mode: true,
            relay_host: None,
            relay_control_port: 40000,
            relay_public_host: None,
            relay_public_port: 25565,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveSettingsInput {
    pub relay_host: Option<String>,
    pub relay_control_port: u16,
    pub relay_public_host: Option<String>,
    pub relay_public_port: u16,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum TunnelProtocol {
    Tcp,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq, Hash)]
pub enum RelayRegion {
    Eu,
    Canada,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub enum TunnelStatus {
    Draft,
    Starting,
    Running,
    Stopped,
    Error,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessInspection {
    pub port: u16,
    pub listening: bool,
    pub pid: Option<u32>,
    pub process_name: Option<String>,
    pub executable_path: Option<String>,
    pub app_type: Option<String>,
    pub summary: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct TunnelRuntimeStats {
    pub latency_ms: Option<u32>,
    pub bytes_in: u64,
    pub bytes_out: u64,
    pub uptime_seconds: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TunnelDraft {
    pub nickname: Option<String>,
    pub protocol: TunnelProtocol,
    pub local_port: u16,
    pub region: RelayRegion,
    pub provider_key: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TunnelRecord {
    pub id: String,
    pub nickname: Option<String>,
    pub protocol: TunnelProtocol,
    pub local_port: u16,
    pub region: RelayRegion,
    pub provider_key: String,
    pub status: TunnelStatus,
    pub public_hostname: Option<String>,
    pub public_port: Option<u16>,
    pub created_at: String,
    pub updated_at: String,
    pub last_started_at: Option<String>,
    pub last_inspection: Option<ProcessInspection>,
    pub runtime_stats: TunnelRuntimeStats,
    pub error_message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityLogEntry {
    pub id: String,
    pub created_at: String,
    pub level: LogLevel,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LogLevel {
    Info,
    Success,
    Warning,
    Error,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BootstrapPayload {
    pub profile: Option<UserProfileDto>,
    pub settings: AppSettings,
    pub tunnels: Vec<TunnelRecord>,
    pub logs: Vec<ActivityLogEntry>,
}
