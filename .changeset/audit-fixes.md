---
default: minor
---

# Readable secondary text, keyboard focus and a phone layout

Secondary text (captions, column headers, placeholders, counts) now meets the 4.5:1 contrast minimum in both themes.
File-priority dropdowns, the filter builder and the torrent list show where keyboard focus is, and screen readers
announce the torrent list as a list of selectable rows.

On screens narrower than 768 px the sidebar becomes a drawer, list rows show name and progress, settings sections
become a scrolling strip, and the torrent page header wraps, so the web UI works in a phone browser without
sideways scrolling.

Also: posters behind list rows fade out before the number columns, the last column header is no longer covered
by the columns button, the settings and torrent pages load on first use, and looping animations stop when the
system asks for reduced motion.
