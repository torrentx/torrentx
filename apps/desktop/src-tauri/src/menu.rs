//! macOS menu bar, described by `menu.json` and labelled from the web UI's i18n dictionaries.
//! A command item asks the page to run that registry command (`window.__txCommand`); the page never
//! calls the shell.

use std::collections::HashMap;
use std::sync::{Mutex, OnceLock};

use serde::Deserialize;
use tauri::menu::{IsMenuItem, Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Manager, Wry};
use torrentx_server::config::Language;

const MENU: &str = include_str!("../menu.json");
const RELEASE_NOTES: &str = "https://github.com/torrentx/torrentx/releases";
const COMMAND: &str = "cmd:";

#[derive(Deserialize)]
struct MenuFile {
    menus: Vec<MenuDef>,
}

#[derive(Deserialize)]
struct MenuDef {
    title: String,
    items: Vec<Item>,
}

#[derive(Deserialize)]
#[serde(untagged)]
enum Item {
    Command {
        command: String,
        accelerator: Option<String>,
    },
    Predefined {
        predefined: String,
    },
    Shell {
        shell: String,
        label: String,
    },
    Separator(String),
}

fn dictionary(lang: &str) -> &'static HashMap<String, String> {
    static DICTS: OnceLock<HashMap<&'static str, HashMap<String, String>>> = OnceLock::new();
    let dicts = DICTS.get_or_init(|| {
        [
            ("en", include_str!("../../../../packages/ui/src/i18n/en.json")),
            ("fr", include_str!("../../../../packages/ui/src/i18n/fr.json")),
            ("de", include_str!("../../../../packages/ui/src/i18n/de.json")),
            ("es", include_str!("../../../../packages/ui/src/i18n/es.json")),
            ("ru", include_str!("../../../../packages/ui/src/i18n/ru.json")),
            ("zh", include_str!("../../../../packages/ui/src/i18n/zh.json")),
        ]
        .into_iter()
        .map(|(lang, json)| (lang, serde_json::from_str(json).expect("i18n dictionary is valid JSON")))
        .collect()
    });
    dicts.get(lang).unwrap_or(&dicts["en"])
}

/// The label for `key` in `lang`, else English, else the key itself (menu titles like "TorrentX").
fn label(lang: &str, key: &str) -> String {
    dictionary(lang)
        .get(key)
        .or_else(|| dictionary("en").get(key))
        .cloned()
        .unwrap_or_else(|| key.to_string())
}

/// The registry's binding form (`Mod+Shift+T`) as an accelerator; `Mod` is ⌘ on macOS.
fn accelerator(binding: &str) -> String {
    binding.replace("Mod+", "CmdOrCtrl+")
}

fn predefined(app: &AppHandle, name: &str) -> tauri::Result<PredefinedMenuItem<Wry>> {
    match name {
        "about" => PredefinedMenuItem::about(app, None, None),
        "services" => PredefinedMenuItem::services(app, None),
        "hide" => PredefinedMenuItem::hide(app, None),
        "hideOthers" => PredefinedMenuItem::hide_others(app, None),
        "showAll" => PredefinedMenuItem::show_all(app, None),
        "quit" => PredefinedMenuItem::quit(app, None),
        "undo" => PredefinedMenuItem::undo(app, None),
        "redo" => PredefinedMenuItem::redo(app, None),
        "cut" => PredefinedMenuItem::cut(app, None),
        "copy" => PredefinedMenuItem::copy(app, None),
        "paste" => PredefinedMenuItem::paste(app, None),
        "selectAll" => PredefinedMenuItem::select_all(app, None),
        "fullscreen" => PredefinedMenuItem::fullscreen(app, None),
        "minimize" => PredefinedMenuItem::minimize(app, None),
        "zoom" => PredefinedMenuItem::maximize(app, None),
        "closeWindow" => PredefinedMenuItem::close_window(app, None),
        "bringAllToFront" => PredefinedMenuItem::bring_all_to_front(app, None),
        other => panic!("menu.json: unknown predefined item {other}"),
    }
}

fn build(app: &AppHandle, lang: &str) -> tauri::Result<Menu<Wry>> {
    let file: MenuFile = serde_json::from_str(MENU).expect("menu.json is valid");
    let menu = Menu::new(app)?;
    for def in &file.menus {
        let mut items: Vec<Box<dyn IsMenuItem<Wry>>> = Vec::new();
        for item in &def.items {
            items.push(match item {
                // `textEditing` / `local` commands have no accelerator in menu.json: a native key equivalent would
                // act before the page can tell a text field from the list.
                // shortcut: these items show no key in the menu; upgrade when the page can tell the shell where focus is.
                Item::Command { command, accelerator: key } => Box::new(MenuItem::with_id(
                    app,
                    format!("{COMMAND}{command}"),
                    label(lang, &format!("cmd.{command}")),
                    true,
                    key.as_deref().map(accelerator),
                )?),
                Item::Shell { shell, label: key } => {
                    Box::new(MenuItem::with_id(app, shell, label(lang, key), true, None::<&str>)?)
                }
                Item::Predefined { predefined: name } => Box::new(predefined(app, name)?),
                Item::Separator(s) => {
                    debug_assert_eq!(s, "-", "menu.json: unknown item");
                    Box::new(PredefinedMenuItem::separator(app)?)
                }
            });
        }
        let refs: Vec<&dyn IsMenuItem<Wry>> = items.iter().map(|i| i.as_ref()).collect();
        let submenu = Submenu::with_items(app, label(lang, &def.title), true, &refs)?;
        match def.title.as_str() {
            "menu.window" => submenu.set_as_windows_menu_for_nsapp()?,
            "menu.help" => submenu.set_as_help_menu_for_nsapp()?,
            _ => {}
        }
        menu.append(&submenu)?;
    }
    Ok(menu)
}

/// The language the menu was last built in.
pub struct MenuLanguage(pub Mutex<Option<Language>>);

/// Builds the menu bar in `language`, unless it already is.
pub fn apply(app: &AppHandle, language: Language) {
    let state = app.state::<MenuLanguage>();
    let mut current = state.0.lock().unwrap();
    if *current == Some(language) {
        return;
    }
    let lang = serde_json::to_value(language)
        .ok()
        .and_then(|v| v.as_str().map(str::to_string))
        .unwrap_or_else(|| "en".into());
    match build(app, &lang).and_then(|menu| app.set_menu(menu)) {
        Ok(_) => *current = Some(language),
        Err(e) => tracing::warn!("cannot build the menu bar: {e}"),
    }
}

/// A menu bar choice: a command runs in the page, which is shown first.
pub fn on_event(app: &AppHandle, id: &str) {
    if let Some(command) = id.strip_prefix(COMMAND) {
        crate::show_window(app);
        crate::call_page(app, &format!("window.__txCommand({})", serde_json::json!(command)));
    } else if id == "releaseNotes" {
        use tauri_plugin_opener::OpenerExt as _;
        let _ = app.opener().open_url(RELEASE_NOTES, None::<&str>);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn menu_file_parses_and_labels_resolve() {
        let file: MenuFile = serde_json::from_str(MENU).unwrap();
        assert_eq!(file.menus.len(), 7);
        for def in &file.menus {
            for item in &def.items {
                if let Item::Command { command, .. } = item {
                    assert!(dictionary("en").contains_key(&format!("cmd.{command}")), "{command}");
                }
                if let Item::Separator(s) = item {
                    assert_eq!(s, "-");
                }
            }
        }
        assert_eq!(label("de", "menu.file"), dictionary("de")["menu.file"]);
        assert_eq!(label("de", "TorrentX"), "TorrentX");
        assert_eq!(accelerator("Mod+Shift+T"), "CmdOrCtrl+Shift+T");
    }
}
