import type { Field } from "@torrentx/query";

export type Column = "name" | "size" | "progress" | "down" | "up" | "peers" | "ratio" | "state" | "tags" | "tracker";

/** The query field a column header sorts by: headers only edit the `sort:` chip. */
export const SORT_FIELD: Record<Column, Field> = {
  name: "name",
  size: "size",
  progress: "progress",
  down: "down",
  up: "up",
  peers: "peers",
  ratio: "ratio",
  state: "state",
  tags: "tag",
  tracker: "tracker",
};

// Shared by the list header and the rows so both always show the same, aligned columns (widths from
// the `Row / Torrent` canvas component). Fixed columns never shrink or wrap; lower-priority ones hide
// when the list gets narrower, including when a sidebar takes up space.
const FIXED = "shrink-0 whitespace-nowrap";
export const COLUMNS: Record<Column, string> = {
  name: "flex-1 min-w-0 text-left",
  size: `hidden [@container(min-width:768px)]:block w-[70px] text-right ${FIXED}`,
  progress: `w-[94px] [@container(min-width:390px)]:w-[120px] ${FIXED}`,
  down: `hidden [@container(min-width:640px)]:block w-[88px] text-right ${FIXED}`,
  up: `hidden [@container(min-width:640px)]:block w-[88px] text-right ${FIXED}`,
  peers: `hidden [@container(min-width:900px)]:block w-[46px] text-right ${FIXED}`,
  ratio: `hidden [@container(min-width:900px)]:block w-[50px] text-right ${FIXED}`,
  state: `hidden [@container(min-width:640px)]:block w-[86px] text-left ${FIXED}`,
  tags: `hidden [@container(min-width:1000px)]:flex w-[110px] text-left ${FIXED}`,
  tracker: `hidden [@container(min-width:1120px)]:block w-[140px] text-right ${FIXED}`,
};

/** The default left-to-right order. */
export const COLUMN_ORDER = Object.keys(COLUMNS) as Column[];

/** A saved order, repaired: unknown names dropped, duplicates removed, missing columns appended. */
export function columnOrder(saved: unknown): Column[] {
  const known = Array.isArray(saved) ? saved.filter((c): c is Column => COLUMN_ORDER.includes(c as Column)) : [];
  const unique = [...new Set(known)];
  return [...unique, ...COLUMN_ORDER.filter((c) => !unique.includes(c))];
}

/** `order` with the column at `from` moved to index `to`. */
export function moveColumn(order: Column[], from: number, to: number): Column[] {
  const next = [...order];
  const [moved] = next.splice(from, 1);
  if (moved === undefined) return order;
  next.splice(Math.max(0, Math.min(to, next.length)), 0, moved);
  return next;
}

/** Where a column dragged from `from` lands when dropped in gap `gap` (0 = before the first, n = after the last). */
export const dropIndex = (from: number, gap: number) => (gap > from ? gap - 1 : gap);

/**
 * Widths the user dragged, in px; a column without one keeps its default. Without a `name` width, `name` fills the
 * rest; with one, the row is laid out from the left and a filler takes the rest (see `resizeColumn`).
 */
export type ColumnWidths = Partial<Record<Column, number>>;

export const MIN_COLUMN = 44;
export const MAX_COLUMN = 600;
/** `name` may be dragged as wide as the screen; the others stay below `MAX_COLUMN`. */
export const MAX_NAME = 4000;
export const clampWidth = (px: number, column?: Column) => Math.round(Math.max(MIN_COLUMN, Math.min(column === "name" ? MAX_NAME : MAX_COLUMN, px)));

/** Saved widths, repaired: only known columns with numeric widths, clamped. */
export function columnWidths(saved: unknown): ColumnWidths {
  if (!saved || typeof saved !== "object") return {};
  return Object.fromEntries(
    Object.entries(saved).flatMap(([key, px]) => (COLUMN_ORDER.includes(key as Column) && typeof px === "number" && Number.isFinite(px) ? [[key, clampWidth(px, key as Column)]] : [])),
  );
}

/** A cell's inline width; a pinned `name` may still shrink, so the row never overflows its screen. */
export function widthStyle(column: Column, widths: ColumnWidths): { width: number; flex?: string } | undefined {
  const width = widths[column];
  if (width === undefined) return undefined;
  // shortcut: a full row squeezes `name` instead of scrolling sideways as a spreadsheet would; add a horizontal scroll if that bites.
  return column === "name" ? { width, flex: "0 1 auto" } : { width };
}

/**
 * Widths after dragging the border to the right of `column` to `px`, as in a spreadsheet: that column takes the width,
 * the border follows the pointer and the columns after it move. A filling `name` would hold the right side still and
 * move the column instead, so its current width (`nameNow`) is pinned first and the filler at the row end takes the rest.
 */
export function resizeColumn(widths: ColumnWidths, column: Column, px: number, nameNow: number): ColumnWidths {
  return { ...widths, name: widths.name ?? clampWidth(nameNow, "name"), [column]: clampWidth(px, column) };
}
