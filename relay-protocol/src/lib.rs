use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum RelayMessage {
    Register {
        tunnel_id: String,
        display_name: String,
        requested_public_port: u16,
    },
    RegisterAck {
        assigned_public_host: String,
        assigned_public_port: u16,
        notice: String,
    },
    ServerNotice {
        level: RelayNoticeLevel,
        message: String,
    },
    OpenConnection {
        connection_id: u64,
        remote_addr: String,
    },
    Data {
        connection_id: u64,
        bytes: Vec<u8>,
    },
    CloseConnection {
        connection_id: u64,
        reason: Option<String>,
    },
    Ping,
    Pong,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum RelayNoticeLevel {
    Info,
    Warning,
    Error,
}

