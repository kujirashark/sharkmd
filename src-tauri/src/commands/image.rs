use super::fs::{is_markdown, MAX_FILE_SIZE};
use crate::error::{AppError, AppResult};
use percent_encoding::percent_decode_str;
use std::path::{Component, Path, PathBuf};
use tokio::{fs, io::AsyncReadExt};

fn invalid_image() -> AppError {
    AppError::new("invalid_image", "图片路径或格式不受支持")
}

fn image_format_matches(ext: &str, bytes: &[u8]) -> bool {
    match ext {
        "png" => bytes.starts_with(b"\x89PNG\r\n\x1a\n"),
        "jpg" | "jpeg" => bytes.starts_with(b"\xff\xd8\xff"),
        "gif" => bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a"),
        "webp" => bytes.starts_with(b"RIFF") && bytes.get(8..12) == Some(b"WEBP"),
        "bmp" => bytes.starts_with(b"BM"),
        "svg" => std::str::from_utf8(bytes).is_ok_and(|s| {
            let s = s.trim_start_matches('\u{feff}').trim_start();
            s.starts_with("<svg")
                || ((s.starts_with("<?xml") || s.starts_with("<!--")) && s.contains("<svg"))
        }),
        _ => false,
    }
}

async fn load_image(document_path: &Path, src: &str) -> AppResult<Vec<u8>> {
    if !document_path.is_absolute() || !is_markdown(document_path) || src.len() > 4096 {
        return Err(invalid_image());
    }
    let relative = percent_decode_str(src.split(['?', '#']).next().unwrap_or_default())
        .decode_utf8()
        .map_err(|_| invalid_image())?
        .replace('\\', "/");
    let path = Path::new(&relative);
    if relative.contains([':', '\0'])
        || path
            .components()
            .any(|c| !matches!(c, Component::Normal(_) | Component::CurDir))
    {
        return Err(invalid_image());
    }
    let ext = path
        .extension()
        .and_then(|s| s.to_str())
        .ok_or_else(invalid_image)?
        .to_ascii_lowercase();
    if !matches!(
        ext.as_str(),
        "png" | "jpg" | "jpeg" | "gif" | "webp" | "bmp" | "svg"
    ) || !fs::metadata(document_path).await?.is_file()
    {
        return Err(invalid_image());
    }

    // 按原稿所在目录解析。规范化后再次检查，避免符号链接指向目录以外的文件。
    let root = fs::canonicalize(document_path.parent().ok_or_else(invalid_image)?).await?;
    let target = fs::canonicalize(root.join(path)).await?;
    if !target.starts_with(&root) || !fs::metadata(&target).await?.is_file() {
        return Err(invalid_image());
    }
    let file = fs::File::open(target).await?;
    let mut bytes = Vec::new();
    file.take(MAX_FILE_SIZE + 1).read_to_end(&mut bytes).await?;
    if bytes.len() as u64 > MAX_FILE_SIZE {
        return Err(AppError::new("file_too_large", "图片超过 10 MB"));
    }
    if !image_format_matches(&ext, &bytes) {
        return Err(invalid_image());
    }
    Ok(bytes)
}

/// 只返回原稿旁的图片数据，避免将二进制逐字节序列化成 JSON 数组。
#[tauri::command(rename_all = "camelCase")]
pub async fn read_document_image(
    document_path: PathBuf,
    src: String,
) -> AppResult<tauri::ipc::Response> {
    Ok(tauri::ipc::Response::new(
        load_image(&document_path, &src).await?,
    ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn reads_relative_images_with_encoded_names() {
        let dir = tempfile::tempdir().unwrap();
        let doc = dir.path().join("说明.MD");
        fs::write(&doc, "").await.unwrap();
        fs::create_dir(dir.path().join("assets")).await.unwrap();
        let svg = b"<svg xmlns=\"http://www.w3.org/2000/svg\"></svg>";
        fs::write(dir.path().join("assets/图 1.SVG"), svg)
            .await
            .unwrap();
        assert_eq!(
            load_image(&doc, "./assets/图%201.SVG#id").await.unwrap(),
            svg
        );
    }

    #[tokio::test]
    async fn refuses_non_local_paths_and_invalid_images() {
        let dir = tempfile::tempdir().unwrap();
        let doc = dir.path().join("note.md");
        fs::write(&doc, "").await.unwrap();
        fs::write(dir.path().join("wrong.png"), "普通文本")
            .await
            .unwrap();
        for src in [
            "../a.png",
            "%2e%2e%2fa.png",
            "..\\a.png",
            "https://example.org/a.png",
            "//host/a.png",
            "C:/a.png",
            "file:///a.png",
            "note.md",
            "wrong.png",
        ] {
            assert_eq!(
                load_image(&doc, src).await.unwrap_err().code,
                "invalid_image",
                "{src}"
            );
        }
        let file = fs::File::create(dir.path().join("large.jpg"))
            .await
            .unwrap();
        file.set_len(MAX_FILE_SIZE + 1).await.unwrap();
        assert_eq!(
            load_image(&doc, "large.jpg").await.unwrap_err().code,
            "file_too_large"
        );
    }

    #[cfg(unix)]
    #[tokio::test]
    async fn refuses_symlinks_outside_document_directory() {
        let dir = tempfile::tempdir().unwrap();
        let notes = dir.path().join("notes");
        fs::create_dir(&notes).await.unwrap();
        let doc = notes.join("note.md");
        fs::write(&doc, "").await.unwrap();
        let other = dir.path().join("other.png");
        fs::write(&other, b"\x89PNG\r\n\x1a\n").await.unwrap();
        std::os::unix::fs::symlink(other, notes.join("image.png")).unwrap();
        assert_eq!(
            load_image(&doc, "image.png").await.unwrap_err().code,
            "invalid_image"
        );
    }
}
