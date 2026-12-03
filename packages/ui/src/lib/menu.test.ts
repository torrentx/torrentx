// The macOS menu bar (apps/desktop/src-tauri/menu.json) lists every registry command with its macOS key.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { COMMAND_IDS, COMMANDS } from "./commands.ts";
import { platformKeys } from "./keymap.ts";

type Item = string | { command?: string; accelerator?: string; predefined?: string; shell?: string; label?: string };
const menu = JSON.parse(readFileSync(new URL("../../../../apps/desktop/src-tauri/menu.json", import.meta.url), "utf8")) as { menus: { title: string; items: Item[] }[] };
const items = menu.menus.flatMap((m) => m.items).filter((i): i is Exclude<Item, string> => typeof i !== "string");
const hasModifier = (binding: string) => /(^|\+)(Mod|Ctrl|Alt)\+/.test(binding);

test("the menu bar has the seven macOS menus", () => {
  assert.deepEqual(
    menu.menus.map((m) => m.title),
    ["TorrentX", "menu.file", "menu.edit", "menu.view", "menu.torrent", "menu.window", "menu.help"],
  );
  for (const m of menu.menus) for (const i of m.items) if (typeof i === "string") assert.equal(i, "-");
});

test("every non-hidden command is in the menu bar once, every id exists", () => {
  const listed = items.flatMap((i) => (i.command ? [i.command] : []));
  for (const id of listed) assert.ok(COMMAND_IDS.has(id), `menu.json: unknown command ${id}`);
  assert.equal(new Set(listed).size, listed.length, "a command is listed twice");
  for (const def of COMMANDS.filter((d) => !d.hidden)) assert.ok(listed.includes(def.id), `${def.id} is not in menu.json`);
});

test("accelerators are the command's macOS key, only for global modifier keys", () => {
  for (const item of items.filter((i) => i.command)) {
    const def = COMMANDS.find((d) => d.id === item.command)!;
    const key = platformKeys(def.keys, true)[0];
    const native = !def.local && !def.textEditing && key !== undefined && hasModifier(key);
    assert.equal(item.accelerator, native ? key : undefined, `${def.id}: accelerator`);
  }
});
