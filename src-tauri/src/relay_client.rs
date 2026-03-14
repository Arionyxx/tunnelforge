use anyhow::{anyhow, bail, Context, Result};
use std::{collections::HashMap, sync::{Arc, Mutex as StdMutex}};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::TcpStream,
    sync::{mpsc, oneshot, Mutex},
    task::JoinHandle,
};
use tunnelforge_relay_protocol::RelayMessage;

use crate::models::AppSettings;

#[derive(Default)]
pub struct RelayAgentRegistry {
    pub handles: StdMutex<HashMap<String, RelayAgentHandle>>,
}

pub struct RelayAgentHandle {
    pub stop_tx: Option<oneshot::Sender<()>>,
    pub join: JoinHandle<()>,
}

#[derive(Clone)]
enum SocketCommand {
    Data(Vec<u8>),
    Close,
}

pub async fn start_agent(
    tunnel_id: String,
    display_name: String,
    local_port: u16,
    settings: AppSettings,
) -> Result<RelayAgentHandle> {
    let relay_host = settings
        .relay_host
        .clone()
        .filter(|value| !value.trim().is_empty())
        .ok_or_else(|| anyhow!("Relay host is not configured in settings."))?;
    let control_port = settings.relay_control_port;
    let public_port = settings.relay_public_port;
    let endpoint = format!("{relay_host}:{control_port}");
    eprintln!("relay agent connecting to {endpoint}");

    let stream = TcpStream::connect(&endpoint)
        .await
        .with_context(|| format!("failed to connect to relay control endpoint {endpoint}"))?;
    let (mut reader, mut writer) = stream.into_split();

    write_message(
        &mut writer,
        &RelayMessage::Register {
            tunnel_id: tunnel_id.clone(),
            display_name,
            requested_public_port: public_port,
        },
    )
    .await
    .context("failed to send relay register message")?;

    let ack = read_message(&mut reader)
        .await
        .context("failed while waiting for relay register ack")?;
    match ack {
        RelayMessage::RegisterAck {
            assigned_public_host,
            assigned_public_port,
            notice,
        } => {
            eprintln!(
                "relay agent registered: {}:{} ({})",
                assigned_public_host, assigned_public_port, notice
            );
        }
        _ => bail!("relay server did not acknowledge registration"),
    }

    let (control_tx, mut control_rx) = mpsc::unbounded_channel::<RelayMessage>();
    let (stop_tx, mut stop_rx) = oneshot::channel::<()>();
    let writer_task = tokio::spawn(async move {
        while let Some(message) = control_rx.recv().await {
            if write_message(&mut writer, &message).await.is_err() {
                break;
            }
        }
    });

    let handle = tokio::spawn(async move {
        let connection_map = Arc::new(Mutex::new(HashMap::<u64, mpsc::UnboundedSender<SocketCommand>>::new()));
        loop {
            let message = tokio::select! {
                _ = &mut stop_rx => {
                    break;
                }
                result = read_message(&mut reader) => {
                    match result {
                        Ok(message) => message,
                        Err(error) => {
                            eprintln!("relay agent read loop ended: {error:#}");
                            break;
                        }
                    }
                }
            };

            match message {
                RelayMessage::OpenConnection { connection_id, .. } => {
                    let control_tx = control_tx.clone();
                    let connection_map = connection_map.clone();
                    tokio::spawn(async move {
                        if let Err(error) =
                            handle_local_connection(connection_id, local_port, control_tx, connection_map).await
                        {
                            eprintln!("local connection setup failed: {error:#}");
                        }
                    });
                }
                RelayMessage::Data {
                    connection_id,
                    bytes,
                } => {
                    let sender = {
                        let guard = connection_map.lock().await;
                        guard.get(&connection_id).cloned()
                    };
                    if let Some(sender) = sender {
                        let _ = sender.send(SocketCommand::Data(bytes));
                    }
                }
                RelayMessage::CloseConnection { connection_id, .. } => {
                    close_local_connection(&connection_map, connection_id).await;
                }
                RelayMessage::Ping => {
                    let _ = control_tx.send(RelayMessage::Pong);
                }
                RelayMessage::ServerNotice { message, .. } => {
                    eprintln!("relay notice: {message}");
                }
                RelayMessage::Register { .. }
                | RelayMessage::RegisterAck { .. }
                | RelayMessage::Pong => {}
            }
        }

        writer_task.abort();
    });

    Ok(RelayAgentHandle {
        stop_tx: Some(stop_tx),
        join: handle,
    })
}

async fn handle_local_connection(
    connection_id: u64,
    local_port: u16,
    control_tx: mpsc::UnboundedSender<RelayMessage>,
    connection_map: Arc<Mutex<HashMap<u64, mpsc::UnboundedSender<SocketCommand>>>>,
) -> Result<()> {
    let local_endpoint = format!("127.0.0.1:{local_port}");
    let stream = match TcpStream::connect(&local_endpoint).await {
        Ok(stream) => stream,
        Err(error) => {
            eprintln!("failed to connect to local endpoint {local_endpoint}: {error}");
            let _ = control_tx.send(RelayMessage::CloseConnection {
                connection_id,
                reason: Some(format!("failed to connect to local server: {error}")),
            });
            return Err(error.into());
        }
    };

    let (socket_tx, mut socket_rx) = mpsc::unbounded_channel::<SocketCommand>();
    {
        let mut guard = connection_map.lock().await;
        guard.insert(connection_id, socket_tx.clone());
    }

    let (mut reader, mut writer) = stream.into_split();
    let writer_task = tokio::spawn(async move {
        while let Some(command) = socket_rx.recv().await {
            match command {
                SocketCommand::Data(bytes) => {
                    if writer.write_all(&bytes).await.is_err() {
                        break;
                    }
                }
                SocketCommand::Close => break,
            }
        }
    });

    let mut buffer = vec![0_u8; 16 * 1024];
    loop {
        match reader.read(&mut buffer).await {
            Ok(0) => {
                let _ = control_tx.send(RelayMessage::CloseConnection {
                    connection_id,
                    reason: Some("local server closed connection".into()),
                });
                break;
            }
            Ok(size) => {
                let _ = control_tx.send(RelayMessage::Data {
                    connection_id,
                    bytes: buffer[..size].to_vec(),
                });
            }
            Err(error) => {
                let _ = control_tx.send(RelayMessage::CloseConnection {
                    connection_id,
                    reason: Some(format!("local read failed: {error}")),
                });
                break;
            }
        }
    }

    writer_task.abort();
    close_local_connection(&connection_map, connection_id).await;
    Ok(())
}

async fn close_local_connection(
    connection_map: &Arc<Mutex<HashMap<u64, mpsc::UnboundedSender<SocketCommand>>>>,
    connection_id: u64,
) {
    let sender = {
        let mut guard = connection_map.lock().await;
        guard.remove(&connection_id)
    };

    if let Some(sender) = sender {
        let _ = sender.send(SocketCommand::Close);
    }
}

async fn write_message<W>(writer: &mut W, message: &RelayMessage) -> Result<()>
where
    W: AsyncWriteExt + Unpin,
{
    let payload = bincode::serialize(message)?;
    writer.write_u32(payload.len() as u32).await?;
    writer.write_all(&payload).await?;
    writer.flush().await?;
    Ok(())
}

async fn read_message<R>(reader: &mut R) -> Result<RelayMessage>
where
    R: AsyncReadExt + Unpin,
{
    let length = reader.read_u32().await?;
    let mut payload = vec![0_u8; length as usize];
    reader.read_exact(&mut payload).await?;
    Ok(bincode::deserialize(&payload)?)
}
