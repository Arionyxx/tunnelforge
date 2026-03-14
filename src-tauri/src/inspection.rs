use anyhow::{Context, Result};
use std::process::Command;
use sysinfo::{Pid, ProcessesToUpdate, System};

use crate::models::ProcessInspection;

pub fn inspect_port(port: u16) -> Result<ProcessInspection> {
    let output = Command::new("netstat")
        .args(["-ano", "-p", "tcp"])
        .output()
        .context("failed to execute netstat")?;

    let stdout = String::from_utf8_lossy(&output.stdout);
    let pid = stdout
        .lines()
        .filter_map(|line| parse_netstat_line(line))
        .find_map(|(found_port, found_pid, state)| {
            (found_port == port && state.eq_ignore_ascii_case("LISTENING")).then_some(found_pid)
        });

    let mut system = System::new_all();
    system.refresh_processes(ProcessesToUpdate::All, true);

    let process_name = pid.and_then(|pid_value| {
        system
            .process(Pid::from_u32(pid_value))
            .map(|process| process.name().to_string_lossy().to_string())
    });
    let executable_path = pid.and_then(|pid_value| {
        system
            .process(Pid::from_u32(pid_value))
            .and_then(|process| process.exe().map(|path| path.display().to_string()))
    });

    let app_type = classify_app_type(process_name.as_deref(), executable_path.as_deref(), port);
    let summary = match (&process_name, &app_type, pid) {
        (Some(name), Some(kind), Some(pid_value)) => {
            format!("{kind} detected on port {port} via {name} (PID {pid_value}).")
        }
        (Some(name), None, Some(pid_value)) => {
            format!("TCP listener detected on port {port} via {name} (PID {pid_value}).")
        }
        _ => format!("No listening TCP process was found on port {port}."),
    };

    Ok(ProcessInspection {
        port,
        listening: pid.is_some(),
        pid,
        process_name,
        executable_path,
        app_type,
        summary,
    })
}

fn parse_netstat_line(line: &str) -> Option<(u16, u32, String)> {
    let parts: Vec<_> = line.split_whitespace().collect();
    if parts.len() < 5 || parts.first()? != &"TCP" {
        return None;
    }

    let local = parts.get(1)?;
    let state = parts.get(3)?.to_string();
    let pid = parts.get(4)?.parse().ok()?;
    let port = local.rsplit(':').next()?.parse().ok()?;
    Some((port, pid, state))
}

pub(crate) fn classify_app_type(
    process_name: Option<&str>,
    executable_path: Option<&str>,
    port: u16,
) -> Option<String> {
    let process_name = process_name?.to_ascii_lowercase();
    let executable_path = executable_path.unwrap_or_default().to_ascii_lowercase();
    let looks_like_java = process_name.contains("java");
    let looks_like_minecraft = executable_path.contains("minecraft")
        || executable_path.contains("curseforge")
        || executable_path.contains("prism")
        || executable_path.contains("modrinth")
        || port == 25565;

    if looks_like_java && looks_like_minecraft {
        Some("Likely Minecraft Java".into())
    } else if looks_like_java {
        Some("Java process detected".into())
    } else if process_name.contains("bedrock") {
        Some("Minecraft Bedrock-related process".into())
    } else {
        Some("Listening TCP service".into())
    }
}

#[cfg(test)]
mod tests {
    use super::classify_app_type;

    #[test]
    fn classifies_java_minecraft_paths() {
        let result = classify_app_type(Some("javaw.exe"), Some("C:\\CurseForge\\Minecraft\\javaw.exe"), 25565);
        assert_eq!(result.as_deref(), Some("Likely Minecraft Java"));
    }

    #[test]
    fn classifies_plain_java() {
        let result = classify_app_type(Some("java.exe"), Some("C:\\Java\\bin\\java.exe"), 8080);
        assert_eq!(result.as_deref(), Some("Java process detected"));
    }
}
