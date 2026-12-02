---
default: minor
---

# Torrent panel under the list, a full right-click menu and folder browsing

A click on a torrent now shows it in a resizable panel under the list (drag its top edge; double-click resets it),
and the panel follows the arrow keys. Enter on the torrent already shown, a double click or the expand button
opens it as a full page as before. Esc or × closes the panel.

Right-clicking a torrent (or its ⋯ button) opens one menu with everything the torrent page offers: pause or
resume, verify, reannounce, tags, rename, move, show in file manager, copy magnet or info-hash, save the
.torrent file, remove the cover, remove, plus a jump to each section of its panel. Inside a selection it acts on
the whole selection.

Save folders have a Browse button in the add flow and in settings: the desktop app opens the system folder dialog;
a browser lists folders on the machine running TorrentX (`GET /api/v1/fs/dirs`).

Fixes:

- A torrent stopped by an error (for example a full disk) can be resumed again: Resume restarts and re-checks it.
- The list is ordered newest first when no `sort:` is set.
- Windows and Linux use their own shortcuts where macOS ones feel foreign (Alt+← / Alt+→ for back and forward,
  Delete and Shift+Delete to remove), and hints no longer show ⌘ or ⌥ there.
- A skipped file can be set back to Normal from its priority menu; Low and High explain why they are unavailable
  on engines without file priorities.
- The top bar's unlabelled back and forward arrows are gone; the breadcrumb's back button names where it goes.
