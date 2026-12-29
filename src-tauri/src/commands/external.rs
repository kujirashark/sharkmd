use super::fs::is_markdown;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{AppHandle, Emitter, Manager, Runtime};

// 系统的打开事件可能早于 WebView 初始化。先入队，前端监听就绪后再一次性取走。
#[derive(Default)]
pub struct PendingFiles(Mutex<Vec<PathBuf>>);

impl PendingFiles {
    pub fn startup() -> Self {
        let files = Self::default();
        let cwd = std::env::current_dir().unwrap_or_default();
        files.push(std::env::args_os().skip(1).map(PathBuf::from), &cwd);
        files
    }

    fn push(&self, paths: impl IntoIterator<Item = PathBuf>, cwd: &Path) -> bool {
        let mut files = self.0.lock().unwrap();
        let before = files.len();
        for arg in paths {
            let path = match arg.to_str() {
                Some(s) if s.starts_with("file:") => {
                    let Ok(url) = tauri::Url::parse(s) else { continue };
                    let Ok(p) = url.to_file_path() else { continue };
                    p
                }
                Some(s) if s.contains("://") => continue,
                _ => cwd.join(arg),
            };
            if is_markdown(&path) && !files.contains(&path) {
                files.push(path);
            }
        }
        files.len() > before
    }

    fn take(&self) -> Vec<PathBuf> {
        std::mem::take(&mut *self.0.lock().unwrap())
    }
}

#[tauri::command]
pub fn take_open_files(files: tauri::State<'_, PendingFiles>) -> Vec<PathBuf> {
    files.take()
}

pub fn enqueue<R: Runtime>(app: &AppHandle<R>, paths: impl IntoIterator<Item = PathBuf>, cwd: &Path) {
    if app.state::<PendingFiles>().push(paths, cwd) {
        let _ = app.emit("files:open", ());
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn opens_relative_absolute_and_local_urls_once() {
        let tmp = tempfile::tempdir().unwrap();
        let first = tmp.path().join("中文 文件.MD");
        let second = tmp.path().join("笔记.markdown");
        let url = tauri::Url::from_file_path(&second).unwrap();
        let files = PendingFiles::default();
        assert!(files.push([
            "中文 文件.MD".into(), first.clone(), url.as_str().into(), "图片.png".into(),
            "--help".into(), "https://example.org/file.md".into(),
        ], tmp.path()));
        assert_eq!(files.take(), vec![first, second]);
        assert!(files.take().is_empty());
    }
}
