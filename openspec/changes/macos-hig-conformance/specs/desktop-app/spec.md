## ADDED Requirements

### Requirement: macOS menu bar
On macOS the app SHALL provide a menu bar with the menus TorrentX, File, Edit, View, Torrent, Window and Help.
Every command of the UI's command registry that is not hidden SHALL appear in one of them, labelled in the UI
language, and choosing it SHALL have the same effect as the command's button or key. A command with a global key
SHALL show that key as the item's key equivalent. The TorrentX menu SHALL contain About TorrentX, Settings…
(⌘,), Services, Hide TorrentX, Hide Others, Show All and Quit TorrentX (⌘Q). The Edit menu SHALL contain the
standard Undo, Redo, Cut, Copy, Paste and Select All items and they SHALL work in text fields. The View menu
SHALL contain Enter Full Screen (⌃⌘F). The Window menu SHALL contain Minimize, Zoom and Close (⌘W, which hides
the window). The Help menu SHALL open the shortcut sheet and the release notes.

#### Scenario: Command from the menu
- **WHEN** the user chooses File → Add Torrent…
- **THEN** the add flow opens exactly as it does with ⌘O

#### Scenario: Settings in the app menu
- **WHEN** the user chooses TorrentX → Settings…
- **THEN** the settings page opens

#### Scenario: Menu language
- **WHEN** the language preference changes to Deutsch
- **THEN** the command items of the menu bar show German labels without a restart

#### Scenario: Editing keys in a text field
- **WHEN** the focus is in the filter input and the user presses ⌘A
- **THEN** the input's text is selected and the torrent selection does not change

#### Scenario: Registry and menu agree
- **WHEN** a non-hidden command is added to the registry without a menu entry
- **THEN** `pnpm test` fails

### Requirement: Window state restore
The app SHALL restore the main window's size, position, zoomed state and full-screen state from the previous
run. A stored position that is off every connected display SHALL be ignored. "Start minimized" SHALL still keep
the window hidden at launch.

#### Scenario: Relaunch
- **WHEN** the user resizes and moves the window, quits and starts TorrentX again
- **THEN** the window opens with the same size at the same position

#### Scenario: Display removed
- **WHEN** the window was last on an external display that is no longer connected
- **THEN** the window opens fully visible on an available display

### Requirement: Open torrent files and magnet links
The app SHALL register as a handler for `.torrent` files and for the `magnet:` URL scheme. Opening either with
TorrentX SHALL show the main window with the add flow holding that source, whether the app was running or not.
Nothing SHALL be added until the user confirms in the add flow. A `.torrent` file larger than 10 MiB SHALL be
refused with an error dialog.

#### Scenario: Double click in Finder
- **WHEN** TorrentX is not running and the user opens `ubuntu.torrent` with it
- **THEN** TorrentX starts and the add flow shows that torrent's preview

#### Scenario: Magnet link while running
- **WHEN** the window is hidden and the user clicks a `magnet:` link in a browser
- **THEN** the window appears with the add flow holding that magnet link

#### Scenario: Several files
- **WHEN** the user drops three `.torrent` files on the Dock icon
- **THEN** the add flow lists all three

## MODIFIED Requirements

### Requirement: Tray icon and window
The app SHALL show a tray/menu-bar icon. On Windows and Linux, left-clicking the icon SHALL toggle the main
window (show+focus if hidden, hide if visible). On macOS the icon SHALL be a template image that follows the
menu bar's appearance, and clicking it SHALL open its menu. The tray menu SHALL offer: Show TorrentX, Open in
Browser (opens `http://localhost:<port>/` in the default browser), and Quit. Closing the main window SHALL hide
it to the tray rather than quit.

#### Scenario: Toggle window
- **WHEN** the app runs on Windows or Linux, the window is hidden and the user clicks the tray icon
- **THEN** the window appears focused showing the web UI

#### Scenario: Menu bar extra on macOS
- **WHEN** the app runs on macOS and the user clicks the menu bar icon
- **THEN** its menu opens with Show TorrentX as the first item

#### Scenario: Template image
- **WHEN** the macOS menu bar is dark, light or tinted by the wallpaper
- **THEN** the icon is drawn in the menu bar's own foreground colour

#### Scenario: Close hides
- **WHEN** the user closes the main window
- **THEN** the window hides, the tray icon remains, and torrents keep downloading

#### Scenario: Open in browser
- **WHEN** the user picks Open in Browser
- **THEN** the default browser opens the server's UI URL
