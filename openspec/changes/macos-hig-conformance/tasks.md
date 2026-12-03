## 1. Shortcuts and shell hooks (P1)

- [x] 1.1 `commands.ts`: `palette.open` → `["Mod+T", "pc:Mod+P"]`, `list.open` + `mac:Mod+I`,
      `sidebar.toggle` + `mac:Ctrl+Mod+S`; extend the existing keymap test for the three bindings on both platforms
- [x] 1.2 `lib/window.ts`: define `window.__txCommand(id)` (runs a registry command) and `window.__txOpen(source)`
      (opens `AddFlow` with a magnet or a `{name, base64}` file) only when `isTauri`; unit-test the base64 → `File` step
- [x] 1.3 Verify `pnpm lint`, `pnpm typecheck`, `pnpm test`

## 2. Menu bar (P1)

- [x] 2.1 `apps/desktop/src-tauri/menu.json`: the seven menus with command ids, accelerators and predefined items
- [x] 2.2 `lib.rs` (macOS): build the menu from `menu.json` with labels from the embedded i18n JSON for the language
      preference; item handler calls `eval("window.__txCommand('<id>')")`; rebuild on a language change;
      no accelerator on `textEditing` / `local` commands (add the `shortcut:` comment from design decision 3)
- [x] 2.3 `node --test`: every non-hidden registry command is in `menu.json`, every id exists, every accelerator
      equals the command's macOS key
- [ ] 2.4 Verify by hand on macOS: each menu opens, Add Torrent…, Settings… and Enter Full Screen work, ⌘A / ⌘Z /
      ⌘C / ⌘V work in the filter input, no command runs twice

## 3. Menu bar extra and window (P1 / P2)

- [x] 3.1 Add `icons/tray-template.png` + `@2x` (monochrome, alpha); macOS: `icon_as_template(true)`,
      `show_menu_on_left_click(true)`, no click handler; other platforms unchanged
- [x] 3.2 Add `tauri-plugin-window-state`; keep `start_minimized` hiding the window
- [ ] 3.3 Verify by hand: the icon reads in a dark and a light menu bar; size and position survive a relaunch;
      `cargo test --workspace`

## 4. Open with (P2)

- [x] 4.1 `tauri.conf.json`: `bundle.fileAssociations` for `.torrent`; add `tauri-plugin-deep-link` with `magnet`
- [x] 4.2 `lib.rs`: handle `RunEvent::Opened` and single-instance arguments; read files (refuse > 10 MiB), queue
      requests until the page has loaded, then `eval("window.__txOpen(...)")` and show the window
- [ ] 4.3 Verify by hand on a release bundle: open a `.torrent` cold and warm, click a magnet link, drop three
      files on the Dock icon; nothing is added before the add flow is confirmed

## 5. Desktop chrome and accessibility settings (P1)

- [x] 5.1 `index.css` under `html[data-desktop]`: `user-select: none`, `cursor: default`,
      `overscroll-behavior: none`; `user-select: text` for inputs and `[data-selectable]`; tag names, hashes,
      paths, figures and terminal output with `data-selectable`
- [x] 5.2 `initDesktopChrome()`: one `contextmenu` listener that prevents the default outside inputs, text areas
      and `[data-selectable]`; skipped in dev
- [x] 5.3 `theme.css`: `@media (prefers-contrast: more)` token overrides for both themes; `index.css`:
      `@media (prefers-reduced-transparency: reduce)` makes backdrops opaque
- [ ] 5.4 Verify by hand with Increase Contrast and Reduce Transparency toggled live, dark and light; measure the
      secondary-text and border contrast ratios; `pnpm lint` (colour check) passes

## 6. Dialogs, copy and type (P2)

- [x] 6.1 `Modal`: confirmation variant without ✕; Return default only when the action keeps files; adopt in the
      remove and quit-style confirmations
- [x] 6.2 `en.json`: title-style capitalization for titles, buttons, tab labels and command titles; `...` → `…`;
      trailing `…` on commands that ask for more input
- [x] 6.3 Lint: fail on `text-[Npx]` with N < 10; `Modal` body and settings row labels at 13 px
- [ ] 6.4 Verify `pnpm lint`, `pnpm typecheck`, `pnpm test`; check the dialogs and settings in German and Russian
      for wrapping

## 7. Visual pass and release notes

- [ ] 7.1 Run the desktop app on macOS and walk every requirement scenario of this change in dark and light
- [x] 7.2 Add the `.changeset/` file (`minor`); update the Desktop and Conventions notes in `CLAUDE.md`
