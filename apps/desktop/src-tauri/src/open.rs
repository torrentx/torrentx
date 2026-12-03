//! `.torrent` files and `magnet:` links opened with TorrentX (Finder, the Dock, a browser, a second launch).
//! Each one opens the page's add flow (`window.__txOpen`); nothing is added before the user confirms there.

use std::path::{Path, PathBuf};

use base64::Engine as _;
use tauri::AppHandle;
use tauri_plugin_dialog::{DialogExt, MessageDialogKind};

/// Larger files are not torrents worth reading into the page.
const MAX_TORRENT_BYTES: u64 = 10 * 1024 * 1024;

/// Opens every magnet link and `.torrent` path (or `file://` URL) among `items`; other arguments are ignored.
/// Relative paths are taken from `cwd` (a second launch's working directory).
pub fn open_all(app: &AppHandle, items: impl IntoIterator<Item = String>, cwd: Option<&Path>) {
    let mut opened = false;
    for item in items {
        let script = if item.get(..7).is_some_and(|s| s.eq_ignore_ascii_case("magnet:")) {
            format!("window.__txOpen({})", serde_json::json!({ "magnet": item }))
        } else {
            let path = match tauri::Url::parse(&item) {
                Ok(url) if url.scheme() == "file" => match url.to_file_path() {
                    Ok(path) => path,
                    Err(_) => continue,
                },
                _ => cwd.map_or_else(|| PathBuf::from(&item), |cwd| cwd.join(&item)),
            };
            if !path.extension().is_some_and(|e| e.eq_ignore_ascii_case("torrent")) {
                continue;
            }
            match read_torrent(&path) {
                Ok((name, base64)) => {
                    format!("window.__txOpen({})", serde_json::json!({ "name": name, "base64": base64 }))
                }
                Err(message) => {
                    app.dialog()
                        .message(message)
                        .title("Cannot open torrent")
                        .kind(MessageDialogKind::Error)
                        .show(|_| {});
                    continue;
                }
            }
        };
        crate::call_page(app, &script);
        opened = true;
    }
    if opened {
        crate::show_window(app);
    }
}

/// The file's name and its bytes in base64 (the page cannot read a path). Err is a user-facing message.
fn read_torrent(path: &Path) -> Result<(String, String), String> {
    let name = path
        .file_name()
        .map_or_else(|| "download.torrent".into(), |n| n.to_string_lossy().into_owned());
    let fail = |e: std::io::Error| format!("{name} cannot be read: {e}");
    if std::fs::metadata(path).map_err(fail)?.len() > MAX_TORRENT_BYTES {
        return Err(format!("{name} is larger than 10 MiB and is not a torrent file TorrentX can open."));
    }
    let bytes = std::fs::read(path).map_err(fail)?;
    Ok((name, base64::engine::general_purpose::STANDARD.encode(bytes)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_small_files_and_refuses_large_ones() {
        let dir = std::env::temp_dir().join(format!("tx-open-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let small = dir.join("ubuntu.torrent");
        std::fs::write(&small, b"d4:infoe").unwrap();
        assert_eq!(read_torrent(&small).unwrap(), ("ubuntu.torrent".into(), "ZDQ6aW5mb2U=".into()));
        let big = dir.join("big.torrent");
        std::fs::File::create(&big).unwrap().set_len(MAX_TORRENT_BYTES + 1).unwrap();
        assert!(read_torrent(&big).unwrap_err().contains("10 MiB"));
        assert!(read_torrent(&dir.join("missing.torrent")).is_err());
        std::fs::remove_dir_all(&dir).unwrap();
    }
}
