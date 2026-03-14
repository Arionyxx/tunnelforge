use anyhow::{bail, Context, Result};
use std::{collections::HashMap, env, sync::Arc};
use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::{TcpListener, TcpStream},
    sync::{mpsc, Mutex},
};
use tunnelforge_relay_protocol::RelayMessage;

#[derive(Clone)]
struct Config {
    control_bind: String,
    public_bind: String,
    public_host: String,
    public_port: u16,
}

#[derive(Clone)]
struct SessionHandle {
    control_tx: mpsc::UnboundedSender<RelayMessage>,
}

#[derive(Default)]
struct RelayState {
    session: Option<SessionHandle>,
    public_connections: HashMap<u64, mpsc::UnboundedSender<SocketCommand>>,
    next_connection_id: u64,
}

#[derive(Clone)]
enum SocketCommand {
    Data(Vec<u8>),
    Close,
}

#[tokio::main]
async fn main() -> Result<()> {
    let config = Config::from_env()?;
    let control_listener = TcpListener::bind(&config.control_bind)
        .await
        .with_context(|| format!("failed to bind control listener on {}", config.control_bind))?;
    let public_listener = TcpListener::bind(&config.public_bind)
        .await
        .with_context(|| format!("failed to bind public listener on {}", config.public_bind))?;

    println!(
        "TunnelForge relay server listening: control={} public={} ({})",
        config.control_bind, config.public_bind, config.public_host
    );

    let state = Arc::new(Mutex::new(RelayState::default()));
    let control_state = state.clone();
    let control_config = config.clone();
    let public_state = state.clone();

    tokio::try_join!(
        run_control_listener(control_listener, control_state, control_config),
        run_public_listener(public_listener, public_state)
    )?;

    Ok(())
}

impl Config {
    fn from_env() -> Result<Self> {
        let control_port = env::var("TUNNELFORGE_CONTROL_PORT")
            .unwrap_or_else(|_| "40000".into())
            .parse::<u16>()
            .context("invalid TUNNELFORGE_CONTROL_PORT")?;
        let public_port = env::var("TUNNELFORGE_PUBLIC_PORT")
            .unwrap_or_else(|_| "25565".into())
            .parse::<u16>()
            .context("invalid TUNNELFORGE_PUBLIC_PORT")?;
        let control_bind = format!("0.0.0.0:{control_port}");
        let public_bind = format!("0.0.0.0:{public_port}");
        let public_host = env::var("TUNNELFORGE_PUBLIC_HOST").unwrap_or_else(|_| {
            env::var("TUNNELFORGE_VM_PUBLIC_IP").unwrap_or_else(|_| "127.0.0.1".into())
        });

        Ok(Self {
            control_bind,
            public_bind,
            public_host,
            public_port,
        })
    }
}

async fn run_control_listener(
    listener: TcpListener,
    state: Arc<Mutex<RelayState>>,
    config: Config,
) -> Result<()> {
    loop {
        let (stream, address) = listener.accept().await?;
        println!("control agent connected from {address}");
        let state = state.clone();
        let config = config.clone();
        tokio::spawn(async move {
            if let Err(error) = handle_control_connection(stream, state, config).await {
                eprintln!("control connection error: {error:#}");
            }
        });
    }
}

async fn handle_control_connection(
    stream: TcpStream,
    state: Arc<Mutex<RelayState>>,
    config: Config,
) -> Result<()> {
    let (mut reader, mut writer) = stream.into_split();
    let register_message = read_message(&mut reader).await?;
    let RelayMessage::Register {
        tunnel_id,
        display_name,
        requested_public_port,
    } = register_message
    else {
        bail!("first relay message must be Register");
    };

    if requested_public_port != config.public_port {
        println!(
            "agent requested public port {}, server is pinned to {}",
            requested_public_port, config.public_port
        );
    }

    let (tx, mut rx) = mpsc::unbounded_channel::<RelayMessage>();
    {
        let mut guard = state.lock().await;
        guard.session = Some(SessionHandle {
            control_tx: tx.clone(),
        });
        guard.public_connections.clear();
        guard.next_connection_id = 1;
    }

    write_message(
        &mut writer,
        &RelayMessage::RegisterAck {
            assigned_public_host: config.public_host.clone(),
            assigned_public_port: config.public_port,
            notice: format!("Relay registered for {display_name} / tunnel {tunnel_id}"),
        },
    )
    .await?;

    let writer_task = tokio::spawn(async move {
        while let Some(message) = rx.recv().await {
            if write_message(&mut writer, &message).await.is_err() {
                break;
            }
        }
    });

    loop {
        match read_message(&mut reader).await {
            Ok(RelayMessage::Data {
                connection_id,
                bytes,
            }) => {
                let maybe_sender = {
                    let guard = state.lock().await;
                    guard.public_connections.get(&connection_id).cloned()
                };
                if let Some(sender) = maybe_sender {
                    let _ = sender.send(SocketCommand::Data(bytes));
                }
            }
            Ok(RelayMessage::CloseConnection { connection_id, .. }) => {
                remove_public_connection(&state, connection_id).await;
            }
            Ok(RelayMessage::Ping) => {
                let _ = tx.send(RelayMessage::Pong);
            }
            Ok(RelayMessage::Pong) => {}
            Ok(RelayMessage::ServerNotice { .. }) => {}
            Ok(RelayMessage::Register { .. } | RelayMessage::RegisterAck { .. } | RelayMessage::OpenConnection { .. }) => {}
            Err(error) => {
                cleanup_session(&state).await;
                writer_task.abort();
                return Err(error);
            }
        }
    }
}

async fn run_public_listener(listener: TcpListener, state: Arc<Mutex<RelayState>>) -> Result<()> {
    loop {
        let (stream, address) = listener.accept().await?;
        let maybe_session = {
            let mut guard = state.lock().await;
            let session = guard.session.clone();
            let connection_id = guard.next_connection_id;
            guard.next_connection_id += 1;
            session.map(|session| (session, connection_id))
        };

        let Some((session, connection_id)) = maybe_session else {
            eprintln!("rejecting public connection from {address}; no active desktop agent");
            continue;
        };

        let (socket_tx, socket_rx) = mpsc::unbounded_channel::<SocketCommand>();
        {
            let mut guard = state.lock().await;
            guard.public_connections.insert(connection_id, socket_tx.clone());
        }
        let _ = session.control_tx.send(RelayMessage::OpenConnection {
            connection_id,
            remote_addr: address.to_string(),
        });

        tokio::spawn(handle_public_connection(
            state.clone(),
            session.control_tx.clone(),
            connection_id,
            stream,
            socket_rx,
        ));
    }
}

async fn handle_public_connection(
    state: Arc<Mutex<RelayState>>,
    control_tx: mpsc::UnboundedSender<RelayMessage>,
    connection_id: u64,
    stream: TcpStream,
    mut socket_rx: mpsc::UnboundedReceiver<SocketCommand>,
) {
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
                    reason: Some("public peer closed connection".into()),
                });
                break;
            }
            Ok(size) => {
                let _ = control_tx.send(RelayMessage::Data {
                    connection_id,
                    bytes: buffer[..size].to_vec(),
                });
            }
            Err(_) => {
                let _ = control_tx.send(RelayMessage::CloseConnection {
                    connection_id,
                    reason: Some("public socket read failed".into()),
                });
                break;
            }
        }
    }

    writer_task.abort();
    remove_public_connection(&state, connection_id).await;
}

async fn remove_public_connection(state: &Arc<Mutex<RelayState>>, connection_id: u64) {
    let sender = {
        let mut guard = state.lock().await;
        guard.public_connections.remove(&connection_id)
    };

    if let Some(sender) = sender {
        let _ = sender.send(SocketCommand::Close);
    }
}

async fn cleanup_session(state: &Arc<Mutex<RelayState>>) {
    let connections = {
        let mut guard = state.lock().await;
        guard.session = None;
        guard.public_connections.drain().map(|(_, sender)| sender).collect::<Vec<_>>()
    };

    for sender in connections {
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
