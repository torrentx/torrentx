//! The app icon follows `preferences.appearance.accent`: the Dock icon on macOS, the window icon elsewhere.
//! The bundle icon (Finder, installers, the Dock while the app is closed) stays green.

use std::sync::atomic::{AtomicU8, Ordering};

use tauri::AppHandle;
use torrentx_server::config::Accent;

/// The applied accent + 1; 0 = none yet (the bundle icon).
static CURRENT: AtomicU8 = AtomicU8::new(0);

fn png(accent: Accent) -> &'static [u8] {
    match accent {
        Accent::Green => include_bytes!("../icons/accent/green.png"),
        Accent::Cyan => include_bytes!("../icons/accent/cyan.png"),
        Accent::Amber => include_bytes!("../icons/accent/amber.png"),
        Accent::Violet => include_bytes!("../icons/accent/violet.png"),
    }
}

fn code(accent: Accent) -> u8 {
    accent as u8 + 1
}

/// Sets the icon for `accent` when it differs from the one shown.
pub fn apply(app: &AppHandle, accent: Accent) {
    if CURRENT.swap(code(accent), Ordering::Relaxed) != code(accent) {
        set(app, accent);
    }
}

/// Re-applies the current accent, for a window built after `apply`.
pub fn reapply(app: &AppHandle) {
    let accent = match CURRENT.load(Ordering::Relaxed) {
        2 => Accent::Cyan,
        3 => Accent::Amber,
        4 => Accent::Violet,
        _ => return, // none yet, or green: the bundle icon already is green
    };
    set(app, accent);
}

#[cfg(target_os = "macos")]
fn set(app: &AppHandle, accent: Accent) {
    let _ = app.run_on_main_thread(move || {
        use objc2::{AnyThread, MainThreadMarker};
        use objc2_app_kit::{NSApplication, NSImage};
        use objc2_foundation::NSData;
        let Some(mtm) = MainThreadMarker::new() else { return };
        let data = NSData::with_bytes(png(accent));
        if let Some(image) = NSImage::initWithData(NSImage::alloc(), &data) {
            // SAFETY: on the main thread, with a valid image.
            unsafe { NSApplication::sharedApplication(mtm).setApplicationIconImage(Some(&image)) };
        }
    });
}

#[cfg(not(target_os = "macos"))]
fn set(app: &AppHandle, accent: Accent) {
    use tauri::{image::Image, Manager};
    let Ok(image) = Image::from_bytes(png(accent)) else { return };
    for w in app.webview_windows().values() {
        if let Err(e) = w.set_icon(image.clone()) {
            tracing::warn!("cannot set window icon: {e}");
        }
    }
}

/// A PNG file of the accent icon for notifications (Windows toast / Linux notify-send take a path).
/// macOS always shows the bundle icon there.
#[cfg(not(target_os = "macos"))]
pub fn notification_path(app: &AppHandle, accent: Accent) -> Option<String> {
    use tauri::Manager;
    let dir = app.path().app_cache_dir().ok()?;
    let file = dir.join(format!("notification-{}.png", code(accent)));
    if !file.exists() {
        std::fs::create_dir_all(&dir).ok()?;
        std::fs::write(&file, png(accent)).ok()?;
    }
    Some(file.to_string_lossy().into_owned())
}
