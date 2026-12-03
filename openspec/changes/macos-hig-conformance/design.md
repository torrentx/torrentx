## Context

The desktop window loads the server's web UI from a loopback URL. The project invariant is that Tauri IPC is
used only for window controls, and `capabilities/window.json` grants only those. The UI already has one command
registry (`packages/ui/src/lib/commands.ts`) with platform-prefixed keys (`mac:` / `pc:`), and `html[data-desktop]`
is set by `initDesktopChrome()` when a Tauri runtime is present.

## Goals / Non-Goals

**Goals:** macOS users find every command in the menu bar, standard system shortcuts do what they do elsewhere,
the window behaves like a window and not a page, system accessibility settings are honoured.

**Non-Goals:** changing the visual identity (see the proposal's non-goals).

## Decisions

### 1. The shell calls the page; the page never calls the shell

Menu items and open-with events reach the UI through `WebviewWindow::eval` on two globals the UI defines in
`lib/window.ts`:

- `window.__txCommand(id)` runs a registry command exactly as its key would.
- `window.__txOpen({ magnet } | { name, base64 })` opens the add flow with that source.

This needs no new capability and keeps the IPC invariant. Alternative considered: Tauri events with `listen` in
the page. Rejected: it widens `window.json` for a remote origin and adds a second path into the registry.

If the page is not loaded yet (cold start from a double-clicked `.torrent`), the shell keeps the pending open
requests and sends them once the page reports ready by the existing page-load hook (`on_page_load`).

### 2. One menu description, checked against the registry

`apps/desktop/src-tauri/menu.json` lists the menus: for each item a registry command id and an optional
accelerator, or a predefined item (`about`, `services`, `hide`, `quit`, `undo`, `copy`, `fullscreen`,
`minimize`, …). Rust reads it with `include_str!`. A `node --test` case asserts every id exists in the registry
and that each accelerator equals the command's macOS key. This is the same drift-guard pattern as the
`torrent.json` fixture. Alternative: generate the file from `commands.ts` at build time. Rejected: a build step
for about fifty lines of JSON.

Labels come from the existing `packages/ui/src/i18n/<lang>.json` files (the command titles the palette already
shows), embedded with `include_str!` and picked by the language preference; the menu is rebuilt when that
preference changes (the shell already follows preference events).

### 3. Which items get a native key equivalent

A native key equivalent is handled by AppKit before the web view sees the key. That is right for global commands
and wrong for commands the registry marks `textEditing` or `local` (⌘A, ⌘Z, ⌘⌫, Space, arrows), because the page
decides by focus whether the key edits text or acts on the list.

- Global commands: accelerator in the menu; the page's own handler for that key never fires in the desktop
  window, so nothing runs twice.
- Edit menu: the predefined Undo, Redo, Cut, Copy, Paste, Select All items, so text fields work as usual.
- `textEditing` and `local` commands: listed in the Torrent menu without an accelerator.
  `// shortcut: these items show no key in the menu; upgrade when the page can tell the shell where focus is.`

### 4. Menu items stay enabled

HIG wants unavailable items dimmed. Dimming needs the page to report selection state to the shell, which is the
IPC direction decision 1 rules out. In this change a selection command chosen with nothing selected shows the
existing "nothing selected" notice. This is a known deviation; it goes away with the same upgrade as decision 3.

### 5. Shortcut changes are macOS-only prefixes

`palette.open` becomes `["Mod+T", "pc:Mod+P"]`; `list.open` gains `mac:Mod+I`; `sidebar.toggle` gains
`mac:Ctrl+Mod+S`. `platformKeys` already filters by prefix, so the shortcut sheet and hints follow. ⌘⇧P
(pause all in tab) stays: the app prints nothing and Page Setup is a convention, not a reserved system key.

### 6. Menu bar extra

macOS: `icon_as_template(true)` with a monochrome glyph, `show_menu_on_left_click(true)`, and no click handler.
Other platforms keep today's code path. The glyph is a new asset (`icons/tray-template.png` and `@2x`, 18 pt
tall, black with alpha) derived from the app mark.

### 7. Window state

`tauri-plugin-window-state` restores size, position, maximized and full-screen state. Hand-written persistence
is more code than the dependency and gets multi-display edge cases wrong. `start_minimized` still wins over the
restored visibility.

### 8. Open with

`bundle.fileAssociations` registers `.torrent` (`application/x-bittorrent`, role Viewer);
`tauri-plugin-deep-link` registers `magnet`. macOS delivers both through `RunEvent::Opened`; the
single-instance plugin already forwards a second launch's arguments on Windows and Linux. A `.torrent` file is
read by the shell (refused over 10 MiB) and passed as base64, because the page cannot read a path. The add flow
shows its normal preview, so nothing is added without the user confirming.

### 9. Desktop chrome is CSS under `html[data-desktop]`

In `apps/web/src/index.css`: `user-select: none` and `cursor: default` on the root, `user-select: text` on
inputs and on elements tagged `data-selectable` (names, hashes, paths, figures, terminal output),
`overscroll-behavior: none` on the root. The browser context menu is suppressed by one `contextmenu` listener in
`initDesktopChrome()` that lets the event through for inputs, text areas and `data-selectable` content. The
browser build keeps browser behaviour.

### 10. Accessibility media queries change tokens, not components

`@media (prefers-contrast: more)` redefines `--ui-border`, `--ui-border-strong` and `--ui-text-3` in
`theme.css` for both themes. `@media (prefers-reduced-transparency: reduce)` sets the backdrop utilities to an
opaque surface in `index.css`. No component changes.

### 11. Dialogs and type

`Modal` gains a `confirm` variant without the ✕ (Esc and Cancel close it). The destructive button stays
red-styled and is not the Return default when the action deletes files. English strings are edited in
`en.json`; other languages keep their own capitalization rules. The type floor is a check in the lint script
that fails on `text-[Npx]` with N < 10, plus 13 px for `Modal` body and settings row labels.

## Risks / Trade-offs

- A native accelerator also fires when focus is in a text field → only global, modifier-based commands get one
  (decision 3).
- macOS users lose click-to-toggle on the menu bar icon → "Show TorrentX" is the first menu item; a Dock click
  still shows the window.
- Hiding the browser context menu removes "Inspect Element" in debug builds → the listener is skipped when
  `import.meta.env.DEV`.
- Title-case edits touch many English strings → the i18n key check keeps the dictionaries in step; no key changes.
- 13 px dialog and settings copy may wrap in German and Russian → checked in task 7.

## Migration Plan

No data migration. The first launch after the update has no stored window state and opens at the current
default size. Rollback is a revert; the window-state file is ignored by older versions.

## Open Questions

- Should the menu bar extra be optional on macOS (a preference to hide it), since the Dock icon already
  reopens the window? Not in this change.
