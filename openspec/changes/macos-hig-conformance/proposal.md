## Why

On macOS TorrentX runs in a native window frame but behaves like a web page inside it. A source audit against
Apple's Human Interface Guidelines (macOS: menus, keyboard, windows, menu bar extras, alerts, accessibility,
writing) found these gaps:

| # | Sev | Finding | Evidence |
|---|-----|---------|----------|
| 1 | P1 | No app menu bar. The window gets Tauri's default menu; none of the ~50 registry commands are reachable from it, so commands are discoverable only through the palette and the shortcut sheet. | `apps/desktop/src-tauri/src/lib.rs` builds only the tray menu |
| 2 | P1 | The palette is bound to ⌘P, the system Print shortcut. | `packages/ui/src/lib/commands.ts:39` |
| 3 | P1 | The menu bar extra uses the full-colour app icon (not a template image) and a click toggles the window instead of opening its menu. | `lib.rs:230-255` (`default_window_icon`, `show_menu_on_left_click(false)`) |
| 4 | P1 | Web-page behaviour leaks into the window: a right click outside a torrent row has no app handler (WKWebView's own menu), interface labels are selectable text (4 `select-none` in the whole UI), and nothing stops the page from rubber-banding. | `onContextMenu` only in `TorrentRow.tsx` / `RowMenu.tsx`; no `user-select` / `overscroll` rule in `index.css` or `theme.css` |
| 5 | P1 | Increase Contrast and Reduce Transparency are ignored. | no `prefers-contrast` / `prefers-reduced-transparency` anywhere; 4 `backdrop-blur` uses |
| 6 | P2 | Window size and position are not remembered between launches. | fixed `inner_size(1100, 720)`, no state persistence |
| 7 | P2 | `.torrent` files and `magnet:` links cannot be opened with TorrentX from Finder, the Dock or a browser. | no `fileAssociations` / URL scheme in `tauri.conf.json` |
| 8 | P2 | Confirmation dialogs follow web conventions: a close ✕ next to a Cancel button, sentence-case titles and buttons ("Remove torrent"), three strings with `...` instead of `…`. | `Modal.tsx:47`, `i18n/en.json` |
| 9 | P2 | Type runs small: 110 uses of 10 px (the HIG minimum for macOS) and 76 of 11 px; dialog and settings body copy sits below the 13 pt macOS body size. Nothing stops a 9 px label from landing. | `text-[10px]` ×110, `text-[11px]` ×76 across `packages/ui/src` |
| 10 | P3 | Finder conventions missing: ⌘I for "Get Info" on a torrent, ⌃⌘S for the sidebar, ⌃⌘F for full screen, a Help menu. | `commands.ts` |

Already conforming, kept as is: native frame with traffic lights and system corners; dark and light parity with
"follow system"; reduced-motion alternatives; ⌘, for settings; ⌘⌫ / ⌥⌘⌫ for remove; ⌘[ / ⌘] for history; closing
the window keeps the app running and a Dock click reopens it; dialogs trap focus, close on Esc and return focus.

Not verified: the rendered window. Tauri's WKWebView exposes no remote debugging, so this audit read source only;
task group 7 is the visual pass.

## What Changes

- **Menu bar** (macOS): TorrentX, File, Edit, View, Torrent, Window and Help menus that list the registry commands
  with their key equivalents, in the UI language. A menu item runs the same command as its button.
- **Shortcuts** (macOS only): the palette drops ⌘P and keeps ⌘T; ⌘I opens the torrent in the pane; ⌃⌘S toggles the
  sidebar (⌘B stays); View → Enter Full Screen is ⌃⌘F. Windows and Linux bindings do not change.
- **Menu bar extra** (macOS): a template image that follows the menu bar's appearance; a click opens the menu.
  **BREAKING** for macOS users who click the icon to toggle the window: the first menu item does that now.
  Windows and Linux keep the click-to-toggle behaviour.
- **Window**: size, position and full-screen state are restored on launch.
- **Open with TorrentX**: `.torrent` files and `magnet:` links open the add flow, whether the app is running or not.
- **Desktop chrome rules** (all desktop platforms, via `html[data-desktop]`): labels and controls are not
  selectable while names, hashes, paths and figures are; no browser context menu on app chrome (text fields keep
  theirs); the page does not overscroll.
- **Accessibility settings**: with Increase Contrast, borders and secondary text get stronger; with Reduce
  Transparency, blurred backdrops become opaque.
- **Dialogs and copy**: a confirmation has Cancel and one action button and no ✕; English titles, buttons and
  menu items use title-style capitalization; `…` replaces `...`.
- **Type floor**: no text under 10 px (lint), and dialog and settings body copy is 13 px.

Non-goals:

- No re-skin. The terminal look, Inter and JetBrains Mono, the token palette and the custom sidebar and toolbar
  stay; HIG allows a custom visual identity and the project's own conventions require this one. No vibrancy.
- No system accent colour. The accent tokens are RGB triplets used with alpha (`rgb(var(--ui-accent) / a)`); the
  CSS `AccentColor` keyword cannot feed them. The four built-in accents stay.
- No Dock badge or Dock progress, no Quick Look, no Touch Bar, no multiple windows.
- No change to the browser build beyond the copy and type changes, which are shared.
- Windows and Linux platform guidelines are out of scope.

## Capabilities

### New Capabilities
<!-- none -->

### Modified Capabilities
- `desktop-app`: adds the macOS menu bar, window state restore and open-with handling; changes the tray icon
  requirement for macOS.
- `web-ui`: changes the keyboard map on macOS; adds desktop chrome rules, system accessibility settings, dialog
  conventions and the type floor.

## Impact

- `apps/desktop/src-tauri`: `lib.rs` (menu, tray, open events), new `menu.json`, `tauri.conf.json`
  (`fileAssociations`, `magnet` scheme), a template tray icon asset, new dependencies
  `tauri-plugin-window-state` and `tauri-plugin-deep-link`.
- `packages/ui`: `lib/commands.ts`, `lib/window.ts` (two global hooks the shell calls), `Modal.tsx`, the add flow
  entry point, `theme.css`, `i18n/*.json`, `scripts/check-colors.mjs` or a sibling lint script.
- `apps/web/src/index.css`: desktop chrome and accessibility media rules.
- No HTTP API change, no model change, no new Tauri capability (the shell calls the page with `eval`, the page
  never calls the shell).
- One `.changeset/` file (`minor`).
