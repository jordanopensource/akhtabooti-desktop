use akhtabooti_core::{search_file, FilePIIs};
use serde::Serialize;
use std::path::Path;
use std::sync::atomic::{AtomicU64, Ordering};
use tauri::ipc::Channel;
use tauri::{Manager, State};
use tauri_plugin_dialog::DialogExt;
use walkdir::WalkDir;

/// One message per file the walker looked at, so the UI can count progress.
#[derive(Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
enum ScanEvent {
    File { pii: FilePIIs },
    Skipped,
}

/// Bumped by `cancel_scan`. A running scan stops once the value differs from
/// the one it started with, so a scan begun after a cancel is never affected.
#[derive(Default)]
struct ScanControl {
    epoch: AtomicU64,
}

#[tauri::command]
async fn scan_path(
    app: tauri::AppHandle,
    path: String,
    on_event: Channel<ScanEvent>,
) -> Result<(), String> {
    if !Path::new(&path).exists() {
        return Err(format!("path not found: {path}"));
    }
    let started = app.state::<ScanControl>().epoch.load(Ordering::SeqCst);

    tauri::async_runtime::spawn_blocking(move || {
        let control = app.state::<ScanControl>();
        let files = WalkDir::new(&path)
            .into_iter()
            .filter_map(Result::ok)
            .filter(|e| e.file_type().is_file());

        for entry in files {
            if control.epoch.load(Ordering::SeqCst) != started {
                break;
            }
            let event = match search_file(&entry.path().to_string_lossy()) {
                Ok(pii) => ScanEvent::File { pii },
                Err(e) => {
                    eprintln!("skipping {}: {e}", entry.path().display());
                    ScanEvent::Skipped
                }
            };
            // The webview may be gone; there is nobody left to tell.
            let _ = on_event.send(event);
        }
    })
    .await
    .map_err(|e| e.to_string())
}

#[tauri::command]
fn cancel_scan(control: State<'_, ScanControl>) {
    control.epoch.fetch_add(1, Ordering::SeqCst);
}

#[tauri::command]
async fn export_report(
    app: tauri::AppHandle,
    contents: String,
    format: String,
    file_name: String,
) -> Result<bool, String> {
    let (label, ext) = match format.as_str() {
        "csv" => ("CSV", "csv"),
        "json" => ("JSON", "json"),
        other => return Err(format!("unsupported export format: {other}")),
    };
    let picked = app
        .dialog()
        .file()
        .set_file_name(format!("{file_name}.{ext}"))
        .add_filter(label, &[ext])
        .blocking_save_file();

    let Some(picked) = picked else {
        return Ok(false);
    };
    let path = picked.into_path().map_err(|e| e.to_string())?;

    tauri::async_runtime::spawn_blocking(move || std::fs::write(&path, contents))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|e| e.to_string())?;

    Ok(true)
}

/// `window.print()` does nothing in WKWebView, so print through the native webview.
#[tauri::command]
fn print_report(window: tauri::WebviewWindow) -> Result<(), String> {
    window.print().map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(ScanControl::default())
        .setup(|app| {
            // akhtabooti-core loads its OCR models from this folder.
            let models_dir = app.path().resource_dir()?.join("models");
            std::env::set_var("AKHTABOOTI_MODELS_DIR", dunce::simplified(&models_dir));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            scan_path,
            cancel_scan,
            export_report,
            print_report
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
