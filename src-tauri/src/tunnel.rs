use anyhow::{bail, Result};
use chrono::Utc;
use rand::Rng;
use std::time::{SystemTime, UNIX_EPOCH};
use uuid::Uuid;

use crate::models::{
    ProcessInspection, RelayRegion, TunnelDraft, TunnelRecord, TunnelRuntimeStats, TunnelStatus,
};

pub trait TunnelProvider {
    fn provider_key(&self) -> &'static str;
    fn create(&self, draft: TunnelDraft, inspection: Option<ProcessInspection>) -> Result<TunnelRecord>;
    fn start(&self, tunnel: &TunnelRecord) -> Result<TunnelRecord>;
    fn stop(&self, tunnel: &TunnelRecord) -> Result<TunnelRecord>;
    fn restart(&self, tunnel: &TunnelRecord) -> Result<TunnelRecord>;
}

#[derive(Default)]
pub struct MockTunnelProvider;

impl TunnelProvider for MockTunnelProvider {
    fn provider_key(&self) -> &'static str {
        "mock"
    }

    fn create(&self, draft: TunnelDraft, inspection: Option<ProcessInspection>) -> Result<TunnelRecord> {
        if draft.local_port == 0 {
            bail!("Port must be between 1 and 65535.");
        }

        let id = Uuid::new_v4().to_string();
        let now = iso_now();
        let slug = slugify(draft.nickname.as_deref().unwrap_or("tunnel"));
        let region_code = match draft.region {
            RelayRegion::Eu => "eu",
            RelayRegion::Canada => "ca",
        };

        Ok(TunnelRecord {
            id,
            nickname: draft.nickname,
            protocol: draft.protocol,
            local_port: draft.local_port,
            region: draft.region,
            provider_key: self.provider_key().into(),
            status: TunnelStatus::Stopped,
            public_hostname: Some(format!("{slug}.{region_code}.mock.tunnelforge.app")),
            public_port: Some(draft.local_port),
            created_at: now.clone(),
            updated_at: now,
            last_started_at: None,
            last_inspection: inspection,
            runtime_stats: TunnelRuntimeStats::default(),
            error_message: None,
        })
    }

    fn start(&self, tunnel: &TunnelRecord) -> Result<TunnelRecord> {
        let mut updated = tunnel.clone();
        updated.status = TunnelStatus::Running;
        updated.updated_at = iso_now();
        updated.last_started_at = Some(updated.updated_at.clone());
        updated.runtime_stats = synthesize_stats(updated.last_started_at.as_deref());
        Ok(updated)
    }

    fn stop(&self, tunnel: &TunnelRecord) -> Result<TunnelRecord> {
        let mut updated = tunnel.clone();
        updated.status = TunnelStatus::Stopped;
        updated.updated_at = iso_now();
        updated.runtime_stats.latency_ms = None;
        Ok(updated)
    }

    fn restart(&self, tunnel: &TunnelRecord) -> Result<TunnelRecord> {
        let restarted = self.stop(tunnel)?;
        self.start(&restarted)
    }
}

pub fn refresh_runtime(tunnel: &mut TunnelRecord) {
    if tunnel.status == TunnelStatus::Running {
        if tunnel.provider_key == "mock" {
            tunnel.runtime_stats = synthesize_stats(tunnel.last_started_at.as_deref());
        } else {
            tunnel.runtime_stats.uptime_seconds = tunnel
                .last_started_at
                .as_deref()
                .and_then(parse_iso_seconds)
                .map_or(0, |epoch| {
                    SystemTime::now()
                        .duration_since(UNIX_EPOCH)
                        .map(|duration| duration.as_secs().saturating_sub(epoch))
                        .unwrap_or_default()
                });
        }
        tunnel.updated_at = iso_now();
    }
}

fn synthesize_stats(started_at: Option<&str>) -> TunnelRuntimeStats {
    let mut rng = rand::rng();
    let uptime_seconds = started_at
        .and_then(parse_iso_seconds)
        .map(|epoch| {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|duration| duration.as_secs().saturating_sub(epoch))
                .unwrap_or_default()
        })
        .unwrap_or(0);

    TunnelRuntimeStats {
        latency_ms: Some(rng.random_range(24..68)),
        bytes_in: uptime_seconds.saturating_mul(1_800),
        bytes_out: uptime_seconds.saturating_mul(2_250),
        uptime_seconds,
    }
}

fn slugify(value: &str) -> String {
    let slug: String = value
        .chars()
        .filter_map(|character| {
            if character.is_ascii_alphanumeric() {
                Some(character.to_ascii_lowercase())
            } else if character.is_ascii_whitespace() || character == '-' || character == '_' {
                Some('-')
            } else {
                None
            }
        })
        .collect();
    slug.trim_matches('-').to_string()
}

pub fn iso_now() -> String {
    Utc::now().to_rfc3339()
}

fn parse_iso_seconds(value: &str) -> Option<u64> {
    chrono::DateTime::parse_from_rfc3339(value)
        .ok()
        .map(|value| value.timestamp().max(0) as u64)
}

#[cfg(test)]
mod tests {
    use super::{refresh_runtime, MockTunnelProvider, TunnelProvider};
    use crate::models::{RelayRegion, TunnelDraft, TunnelProtocol, TunnelStatus};

    #[test]
    fn mock_provider_transitions() {
        let provider = MockTunnelProvider;
        let tunnel = provider
            .create(
                TunnelDraft {
                    nickname: Some("Weekend".into()),
                    protocol: TunnelProtocol::Tcp,
                    local_port: 25565,
                    region: RelayRegion::Eu,
                    provider_key: "mock".into(),
                },
                None,
            )
            .unwrap();
        assert_eq!(tunnel.status, TunnelStatus::Stopped);

        let started = provider.start(&tunnel).unwrap();
        assert_eq!(started.status, TunnelStatus::Running);

        let mut refreshed = started.clone();
        refresh_runtime(&mut refreshed);
        assert!(refreshed.runtime_stats.latency_ms.is_some());

        let stopped = provider.stop(&started).unwrap();
        assert_eq!(stopped.status, TunnelStatus::Stopped);
    }
}
