use crate::error::{AppError, AppResult};
use super::text::{decode, encode, TextFormat};
use notify::{Event, EventKind, RecommendedWatcher, RecursiveMode, Watcher};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;
use std::time::SystemTime;
use tauri::{AppHandle, Emitter, Manager, Runtime};
use tokio::io::AsyncWriteExt;

pub const MAX_FILE_SIZE: u64 = 10 * 1024 * 1024;

pub struct WatcherHandle(pub Mutex<Option<RecommendedWatcher>>);

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct FileContent {
    pub text: String,
    pub format: TextFormat,
    pub size: u64,
    pub mtime_ms: i64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct SaveResult {
    pub mtime_ms: i64,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct DirEntry {
    pub name: String,
    pub path: String,
    pub is_dir: bool,
    pub is_md: bool,
}

#[tauri::command(rename_all = "camelCase")]
pub async fn open_file(path: PathBuf) -> AppResult<FileContent> {
    let meta = tokio::fs::metadata(&path).await?;
    if meta.len() > MAX_FILE_SIZE {
        return Err(AppError::new("file_too_large", format!("文件过大（{} 字节），MVP 限制 10MB", meta.len())));
    }
    let bytes = tokio::fs::read(&path).await?;
    let (text, format) = decode(&bytes)?;
    let mtime_ms = mtime_to_ms(meta.modified().unwrap_or(SystemTime::now()));
    Ok(FileContent { text, format, size: meta.len(), mtime_ms })
}

#[tauri::command(rename_all = "camelCase")]
pub async fn create_file(path: PathBuf) -> AppResult<()> {
    // 由文件系统一次性判断并创建，避免检查后被其他进程抢先创建。
    tokio::fs::OpenOptions::new()
        .write(true)
        .create_new(true)
        .open(&path)
        .await
        .map_err(|e| match e.kind() {
            std::io::ErrorKind::AlreadyExists => {
                AppError::new("file_exists", format!("文件已存在：{}", path.display()))
            }
            _ => e.into(),
        })?;
    Ok(())
}

#[tauri::command(rename_all = "camelCase")]
pub async fn save_document(path: PathBuf, content: String, format: TextFormat) -> AppResult<SaveResult> {
    save_binary_file(path, encode(content, format)?).await
}

#[tauri::command(rename_all = "camelCase")]
pub async fn save_file(path: PathBuf, content: String) -> AppResult<SaveResult> {
    write_atomic(&path, content.as_bytes()).await?;
    let mtime = tokio::fs::metadata(&path).await?.modified().unwrap_or(SystemTime::now());
    Ok(SaveResult { mtime_ms: mtime_to_ms(mtime) })
}

/// Write raw bytes to disk atomically. Used for non-UTF-8 exports like .docx/.pdf.
#[tauri::command(rename_all = "camelCase")]
pub async fn save_binary_file(path: PathBuf, content: Vec<u8>) -> AppResult<SaveResult> {
    write_atomic(&path, &content).await?;
    let mtime = tokio::fs::metadata(&path).await?.modified().unwrap_or(SystemTime::now());
    Ok(SaveResult { mtime_ms: mtime_to_ms(mtime) })
}

#[tauri::command(rename_all = "camelCase")]
pub async fn save_as(src_path: PathBuf, dest_path: PathBuf, content: String) -> AppResult<SaveResult> {
    if let Some(parent) = dest_path.parent() {
        tokio::fs::create_dir_all(parent).await?;
    }
    write_atomic(&dest_path, content.as_bytes()).await?;
    let _ = src_path; // MVP 不做 mtime 校验
    let mtime = tokio::fs::metadata(&dest_path).await?.modified().unwrap_or(SystemTime::now());
    Ok(SaveResult { mtime_ms: mtime_to_ms(mtime) })
}

#[tauri::command(rename_all = "camelCase")]
pub async fn read_dir(path: PathBuf) -> AppResult<Vec<DirEntry>> {
    let mut entries = Vec::new();
    let mut rd = tokio::fs::read_dir(&path).await?;
    while let Some(e) = rd.next_entry().await? {
        let name = e.file_name().to_string_lossy().into_owned();
        let p = e.path();
        let is_dir = e.file_type().await?.is_dir();
        let is_md = !is_dir && is_markdown(&p);
        entries.push(DirEntry { name, path: p.to_string_lossy().into_owned(), is_dir, is_md });
    }
    entries.sort_by(|a, b| a.name.cmp(&b.name));
    Ok(entries)
}

pub(super) fn is_markdown(path: &Path) -> bool {
    let ext = path.extension().and_then(|s| s.to_str()).unwrap_or("");
    ["md", "markdown", "mdown", "mkd", "mdx"].iter().any(|x| ext.eq_ignore_ascii_case(x))
}

pub(super) async fn write_atomic(path: &Path, bytes: &[u8]) -> AppResult<()> {
    // 临时文件与目标同目录，独占创建，不能覆盖已有的 .md.tmp 或并发写入的内容。
    static NEXT: AtomicU64 = AtomicU64::new(0);
    let (tmp, mut file) = loop {
        let id = NEXT.fetch_add(1, Ordering::Relaxed);
        let tmp = path.with_file_name(format!(".sharkmd-{}-{id}.tmp", std::process::id()));
        match tokio::fs::OpenOptions::new().write(true).create_new(true).open(&tmp).await {
            Ok(file) => break (tmp, file),
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.into()),
        }
    };
    let result = async {
        file.write_all(bytes).await?;
        file.flush().await?;
        drop(file);
        tokio::fs::rename(&tmp, path).await
    }.await;
    if result.is_err() {
        let _ = tokio::fs::remove_file(tmp).await;
    }
    result.map_err(Into::into)
}

fn mtime_to_ms(t: SystemTime) -> i64 {
    t.duration_since(SystemTime::UNIX_EPOCH).map(|d| d.as_millis() as i64).unwrap_or(0)
}

#[derive(Debug, Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct ExternalChange {
    pub path: String,
    pub mtime_ms: i64,
}

#[tauri::command(rename_all = "camelCase")]
pub async fn watch<R: Runtime>(path: PathBuf, app: AppHandle<R>) -> AppResult<()> {
    let handle = app.clone();
    let watcher = watch_file(path, move |change| {
        let _ = handle.emit("fs:external-change", change);
    })?;
    let state = app.state::<WatcherHandle>();
    *state.0.lock().unwrap() = Some(watcher);
    Ok(())
}

fn watch_file(path: PathBuf, emit: impl Fn(ExternalChange) + Send + 'static) -> AppResult<RecommendedWatcher> {
    // 原子保存会替换文件本身；监听父目录并仅转发目标文件的事件。
    let dir = path.parent().filter(|p| !p.as_os_str().is_empty()).unwrap_or(Path::new(".")).to_owned();
    let mut watcher = RecommendedWatcher::new(move |event: notify::Result<Event>| {
        let Ok(event) = event else { return };
        if !matches!(event.kind, EventKind::Modify(_) | EventKind::Create(_) | EventKind::Remove(_))
            || !event.paths.iter().any(|p| p.file_name() == path.file_name()) {
            return;
        }
        if let Ok(time) = std::fs::metadata(&path).and_then(|m| m.modified()) {
            emit(ExternalChange { path: path.to_string_lossy().into_owned(), mtime_ms: mtime_to_ms(time) });
        }
    }, notify::Config::default())?;
    watcher.watch(&dir, RecursiveMode::NonRecursive)?;
    Ok(watcher)
}

#[cfg(test)]
#[tokio::test]
async fn watch_survives_atomic_replace() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("note.md");
    std::fs::write(&path, "初始").unwrap();
    let (tx, rx) = std::sync::mpsc::channel();
    let _watcher = watch_file(path.clone(), move |change| { let _ = tx.send(change); }).unwrap();
    for content in ["第一次", "第二次"] {
        write_atomic(&path, content.as_bytes()).await.unwrap();
        let event = rx.recv_timeout(std::time::Duration::from_secs(3)).unwrap();
        assert_eq!(event.path, path.to_string_lossy());
        assert!(event.mtime_ms > 0);
    }
}

#[tauri::command(rename_all = "camelCase")]
pub async fn save_asset(source_dir: PathBuf, filename: String, bytes: Vec<u8>) -> AppResult<String> {
    let ext = std::path::Path::new(&filename)
        .extension().and_then(|s| s.to_str()).unwrap_or("png").to_string();
    let dir = source_dir.join("assets");
    tokio::fs::create_dir_all(&dir).await?;
    use sha2::{Digest, Sha256};
    let mut hasher = Sha256::new();
    hasher.update(&bytes);
    let hash = hex::encode(hasher.finalize());
    let safe_name = format!("{}.{}", &hash[..16], ext);
    let target = dir.join(&safe_name);
    if !target.exists() {
        tokio::fs::write(&target, &bytes).await?;
    }
    let rel = format!("./assets/{}", safe_name);
    Ok(rel)
}
