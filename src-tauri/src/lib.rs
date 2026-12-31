pub mod commands;
pub mod error;
pub mod log_setup;

use commands::external;
use std::path::Path;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default().manage(external::PendingFiles::startup());
    #[cfg(any(target_os = "windows", target_os = "linux"))]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
        external::enqueue(app, args.into_iter().skip(1).map(std::path::PathBuf::from), Path::new(&cwd));
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
        }
    }));
    builder
        .manage(commands::fs::WatcherHandle(std::sync::Mutex::new(None)))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) = event {
                external::enqueue(window.app_handle(), paths.iter().cloned(), Path::new(""));
            }
        })
        .invoke_handler(tauri::generate_handler![
            external::take_open_files,
            commands::fs::open_file,
            commands::fs::create_file,
            commands::fs::save_file,
            commands::fs::save_document,
            commands::fs::save_binary_file,
            commands::fs::save_as,
            commands::fs::read_dir,
            commands::fs::watch,
            commands::fs::save_asset,
            commands::image::read_document_image,
            commands::print::print_to_pdf,
            commands::draft::save_draft,
            commands::draft::list_drafts,
            commands::draft::read_draft,
            commands::draft::delete_draft,
            commands::settings::get_settings,
            commands::settings::set_settings,
            commands::search::list_markdown_files,
            commands::search::search_in_files,
        ])
        .setup(|_app| {
            log_setup::init();
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("无法启动 sharkmd")
        .run(|_app, _event| {
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Opened { urls } = _event {
                let paths = urls.into_iter().filter_map(|url| url.to_file_path().ok());
                external::enqueue(_app, paths, Path::new(""));
            }
        });
}
