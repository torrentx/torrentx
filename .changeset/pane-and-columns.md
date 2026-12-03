---
default: patch
---

# Lighter torrent panel, progress figures in the bar, spreadsheet-style column resizing

The panel under the list drops the torrent header and opens on its section tabs, rising in like the terminal.
The tabs stay in place while each section scrolls on its own.

Each row's progress bar is taller and shows the percentage inside it, in compact rows too; "done" is gone.

Column borders in the list header are visible. Dragging one resizes the column on its left, as in a spreadsheet:
the border follows the pointer, the column is shaded down the list and its width in pixels is shown. The Name
column can be resized too; double-click a border to reset it. A drag released outside the window no longer
gets stuck.
