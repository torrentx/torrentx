import assert from "node:assert/strict";
import { test } from "node:test";
import { COLUMN_ORDER, columnOrder, columnWidths, dropIndex, MIN_COLUMN, moveColumn, resizeColumn } from "./columns.ts";

test("columnOrder repairs a saved order", () => {
  assert.deepEqual(columnOrder(null), COLUMN_ORDER);
  const saved = columnOrder(["tracker", "nope", "name", "tracker"]);
  assert.deepEqual(saved.slice(0, 2), ["tracker", "name"]);
  assert.equal(saved.length, COLUMN_ORDER.length);
  assert.equal(new Set(saved).size, COLUMN_ORDER.length);
});

test("moveColumn moves one column and keeps the rest in order", () => {
  assert.deepEqual(moveColumn(["name", "size", "progress"], 2, 0), ["progress", "name", "size"]);
  assert.deepEqual(moveColumn(["name", "size", "progress"], 0, 9), ["size", "progress", "name"]);
});

test("columnWidths keeps known fixed columns, clamped", () => {
  assert.deepEqual(columnWidths({ size: 10, tracker: 120.4, name: 300, nope: 50, peers: "x" }), { size: MIN_COLUMN, tracker: 120, name: 300 });
  assert.deepEqual(columnWidths(null), {});
});

test("resizeColumn: the left column takes the width, name is pinned once", () => {
  assert.deepEqual(resizeColumn({}, "size", 90, 312.6), { name: 313, size: 90 });
  assert.deepEqual(resizeColumn({ name: 200 }, "size", 10, 999), { name: 200, size: MIN_COLUMN });
  assert.deepEqual(resizeColumn({}, "name", 250, 400), { name: 250 });
});

test("dropIndex: gaps after the dragged column land one earlier", () => {
  assert.equal(dropIndex(2, 0), 0);
  assert.equal(dropIndex(2, 2), 2, "its own gap: no move");
  assert.equal(dropIndex(2, 3), 2, "the gap right after it: no move");
  assert.equal(dropIndex(0, 10), 9, "after the last of ten");
});
