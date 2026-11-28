---
default: minor
---

# Safer remove, undo, and a clearer empty library

The remove dialog now says how much data "Also delete downloaded data" erases and lists the folders it deletes,
starts with Cancel focused, and stays open with the torrent's name when removal fails. After removing torrents with
their data kept, a banner offers Undo, which adds them back to the same folder. Every dialog closes with Esc, keeps
Tab inside it, and returns focus where it was.

The empty library offers "Add .torrent" and "Paste magnet" buttons, and the list shows "Loading torrents…" until the
first answer instead of claiming there are none. Hint texts that described the design rather than the product are
gone from the top bar, the torrent page, Spotlight and the add panel.
