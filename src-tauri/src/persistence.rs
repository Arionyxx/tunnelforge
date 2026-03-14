use anyhow::{Context, Result};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde::de::DeserializeOwned;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

use crate::models::{ActivityLogEntry, TunnelRecord, UserProfile, UserProfileDto};

#[derive(Clone)]
pub struct AppPaths {
    pub avatars: PathBuf,
    pub profile_path: PathBuf,
    pub settings_path: PathBuf,
    pub tunnels_path: PathBuf,
    pub logs_path: PathBuf,
}

impl AppPaths {
    pub fn new(root: PathBuf) -> Result<Self> {
        let avatars = root.join("avatars");
        fs::create_dir_all(&avatars)?;
        fs::create_dir_all(&root)?;
        Ok(Self {
            profile_path: root.join("profile.json"),
            settings_path: root.join("settings.json"),
            tunnels_path: root.join("tunnels.json"),
            logs_path: root.join("logs.json"),
            avatars,
        })
    }
}

pub fn read_json<T: DeserializeOwned>(path: &Path) -> Result<Option<T>> {
    if !path.exists() {
        return Ok(None);
    }

    let content = fs::read_to_string(path)?;
    Ok(Some(serde_json::from_str(&content)?))
}

pub fn write_json<T: Serialize>(path: &Path, value: &T) -> Result<()> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)?;
    }
    let content = serde_json::to_string_pretty(value)?;
    fs::write(path, content)?;
    Ok(())
}

pub fn save_avatar(paths: &AppPaths, data_url: &str) -> Result<Option<String>> {
    if data_url.trim().is_empty() {
        return Ok(None);
    }

    let (prefix, payload) = data_url
        .split_once(',')
        .context("invalid avatar data URL format")?;
    let extension = if prefix.contains("image/png") {
        "png"
    } else if prefix.contains("image/jpeg") {
        "jpg"
    } else if prefix.contains("image/webp") {
        "webp"
    } else {
        "bin"
    };

    let bytes = STANDARD.decode(payload)?;
    let file_name = format!("profile-avatar.{extension}");
    let target = paths.avatars.join(&file_name);
    fs::write(target, bytes)?;
    Ok(Some(file_name))
}

pub fn load_profile_dto(paths: &AppPaths, profile: UserProfile) -> Result<UserProfileDto> {
    let avatar_data_url = profile
        .avatar_file_name
        .as_ref()
        .map(|file_name| avatar_file_to_data_url(paths, file_name))
        .transpose()?;

    Ok(UserProfileDto {
        display_name: profile.display_name,
        avatar_data_url,
    })
}

fn avatar_file_to_data_url(paths: &AppPaths, file_name: &str) -> Result<String> {
    let path = paths.avatars.join(file_name);
    let bytes = fs::read(path)?;
    let extension = file_name.rsplit('.').next().unwrap_or("png");
    let mime = match extension {
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        _ => "image/png",
    };
    Ok(format!("data:{mime};base64,{}", STANDARD.encode(bytes)))
}

pub fn load_tunnels(paths: &AppPaths) -> Result<Vec<TunnelRecord>> {
    Ok(read_json(&paths.tunnels_path)?.unwrap_or_default())
}

pub fn load_logs(paths: &AppPaths) -> Result<Vec<ActivityLogEntry>> {
    Ok(read_json(&paths.logs_path)?.unwrap_or_default())
}
