---
default: minor
---

# A macOS app that behaves like one

On macOS TorrentX now has a full menu bar (TorrentX, File, Edit, View, Torrent, Window, Help) listing every
command with its key, in the UI language; Edit's Undo, Copy, Paste and Select All work in text fields. The menu
bar icon is a template image that follows the menu bar's appearance, and clicking it opens its menu (Show
TorrentX is the first item) instead of toggling the window.

`.torrent` files and `magnet:` links open with TorrentX from Finder, the Dock or a browser, whether the app is
running or not; the add flow shows them and nothing is added until you confirm. The window remembers its size,
position and full-screen state.

Shortcuts on macOS: the palette opens with ⌘T (⌘P is left to Print), ⌘I shows the cursor torrent in the panel,
⌃⌘S toggles the sidebar and ⌃⌘F enters full screen. Windows and Linux keys are unchanged.

In the desktop window, interface labels are no longer selectable text and the web view's page menu (Reload,
Inspect Element) is gone; names, hashes, paths, figures and terminal output stay selectable. Increase Contrast
strengthens borders and secondary text, and Reduce Transparency makes blurred backdrops opaque.

Confirmations have Cancel and one action button, no ✕; Return removes a torrent only when its files are kept.
English titles, buttons and menu items use title case, commands that ask for more input end with `…`, and dialog
and settings text is 13 px. `pnpm lint` fails on text below 10 px.
