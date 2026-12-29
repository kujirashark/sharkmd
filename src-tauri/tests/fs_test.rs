use sharkmd_lib::commands::fs as fs_cmd;
use std::fs;
use tempfile::tempdir;

#[tokio::test]
async fn open_file_reads_utf8_text_and_meta() {
    let dir = tempdir().unwrap();
    let p = dir.path().join("a.md");
    fs::write(&p, "# hello\n").unwrap();
    let fc = fs_cmd::open_file(p.clone()).await.unwrap();
    assert_eq!(fc.text, "# hello\n");
    assert!(fc.size > 0);
    assert!(fc.mtime_ms > 0);
}

#[tokio::test]
async fn open_file_rejects_oversized_file() {
    let dir = tempdir().unwrap();
    let p = dir.path().join("big.md");
    let big = vec![b'x'; 11 * 1024 * 1024];
    fs::write(&p, &big).unwrap();
    let err = fs_cmd::open_file(p).await.unwrap_err();
    assert_eq!(err.code_str(), "file_too_large");
}

#[tokio::test]
async fn save_file_writes_atomically_and_updates_mtime() {
    let dir = tempdir().unwrap();
    let p = dir.path().join("o.md");
    fs::write(&p, "old").unwrap();
    let res = fs_cmd::save_file(p.clone(), "new".into()).await.unwrap();
    assert_eq!(fs::read_to_string(&p).unwrap(), "new");
    assert!(res.mtime_ms > 0);
    assert!(!p.with_extension("md.tmp").exists(), "tmp file should be renamed");
}

#[tokio::test]
async fn read_dir_returns_sorted_entries_and_marks_markdown() {
    let dir = tempdir().unwrap();
    fs::create_dir(dir.path().join("sub")).unwrap();
    fs::write(dir.path().join("b.md"), "").unwrap();
    fs::write(dir.path().join("a.md"), "").unwrap();
    fs::write(dir.path().join("c.txt"), "").unwrap();
    let entries = fs_cmd::read_dir(dir.path().to_path_buf()).await.unwrap();
    let names: Vec<_> = entries.iter().map(|e| e.name.as_str()).collect();
    // 图片面板也使用此命令，文件树按 is_md 过滤。
    assert_eq!(names, vec!["a.md", "b.md", "c.txt", "sub"]);
    let visible: Vec<_> = entries.iter().filter(|e| e.is_dir || e.is_md).map(|e| e.name.as_str()).collect();
    assert_eq!(visible, vec!["a.md", "b.md", "sub"]);
    assert!(entries[0].is_md);
    assert!(!entries[2].is_md);
    // sub is dir
    let sub = entries.iter().find(|e| e.name == "sub").unwrap();
    assert!(sub.is_dir);
}

#[tokio::test]
async fn create_file_never_truncates_existing_data() {
    let dir = tempdir().unwrap();
    let p = dir.path().join("w.md");
    fs_cmd::create_file(p.clone()).await.unwrap();
    fs::write(&p, "v1").unwrap();
    let err = fs_cmd::create_file(p.clone()).await.unwrap_err();
    assert_eq!(err.code_str(), "file_exists");
    assert_eq!(fs::read_to_string(&p).unwrap(), "v1");
}

#[tokio::test]
async fn save_does_not_overwrite_neighboring_tmp() {
    let dir = tempdir().unwrap();
    let p = dir.path().join("a.md");
    let tmp = p.with_extension("md.tmp");
    fs::write(&tmp, "保留").unwrap();
    fs_cmd::save_file(p, "正文".into()).await.unwrap();
    assert_eq!(fs::read_to_string(tmp).unwrap(), "保留");
}

#[tokio::test]
async fn reject_invalid_utf8_instead_of_replacing_characters() {
    let dir = tempdir().unwrap();
    let p = dir.path().join("a.md");
    fs::write(&p, [0xfe, 0xff, 0x00]).unwrap();
    assert_eq!(fs_cmd::open_file(p).await.unwrap_err().code_str(), "invalid_encoding");
}

#[tokio::test]
async fn external_files_preserve_bom_encoding_and_windows_line_endings() {
    let dir = tempdir().unwrap();
    let p = dir.path().join("外部 输入.MD");
    let text = "# 中文\r\n\r\n正文\r\n";
    for bytes in [
        format!("\u{feff}{text}").into_bytes(),
        format!("\u{feff}{text}").encode_utf16().flat_map(u16::to_le_bytes).collect(),
        format!("\u{feff}{text}").encode_utf16().flat_map(u16::to_be_bytes).collect(),
        encoding_rs::GBK.encode(text).0.into_owned(),
    ] {
        fs::write(&p, &bytes).unwrap();
        let file = fs_cmd::open_file(p.clone()).await.unwrap();
        assert_eq!(file.text, text);
        fs_cmd::save_document(p.clone(), text.replace("\r\n", "\n"), file.format).await.unwrap();
        assert_eq!(fs::read(&p).unwrap(), bytes);
    }
}

#[tokio::test]
async fn unrepresentable_gbk_edit_keeps_original() {
    let dir = tempdir().unwrap();
    let p = dir.path().join("旧文档.md");
    let bytes = encoding_rs::GBK.encode("中文").0.into_owned();
    fs::write(&p, &bytes).unwrap();
    let file = fs_cmd::open_file(p.clone()).await.unwrap();
    assert!(fs_cmd::save_document(p.clone(), "中文🦈".into(), file.format).await.is_err());
    assert_eq!(fs::read(&p).unwrap(), bytes);
}
