import type { Window } from "@tauri-apps/api/window";
import type { AddSource } from "./addFlow";

/** True inside the Tauri desktop window (detection only, no IPC). */
export const isTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export type WindowStyle = "mac" | "windows" | "linux";

/** Window button style for a user agent; anything not macOS or Windows gets the Linux buttons. */
export function windowStyle(ua: string): WindowStyle {
  if (/Mac|iPhone|iPad/.test(ua)) return "mac";
  if (/Windows/.test(ua)) return "windows";
  return "linux";
}

export const WINDOW_STYLE: WindowStyle = windowStyle(typeof navigator === "undefined" ? "" : navigator.userAgent);

// The Tauri module is imported lazily so plain browsers never load it.
function call(fn: (w: Window) => Promise<void>) {
  if (!isTauri()) return;
  import("@tauri-apps/api/window")
    .then(({ getCurrentWindow }) => fn(getCurrentWindow()))
    .catch((e) => console.warn("window control failed", e));
}

/** Desktop only: the native folder dialog (the server runs on this machine). `null` when cancelled. */
export async function pickFolderNative(defaultPath: string): Promise<string | null> {
  const { invoke } = await import("@tauri-apps/api/core");
  return invoke<string | null>("plugin:dialog|open", { options: { directory: true, ...(defaultPath.trim() && { defaultPath: defaultPath.trim() }) } });
}

export const closeWindow = () => call((w) => w.hide());
export const minimizeWindow = () => call((w) => w.minimize());
export const toggleMaximizeWindow = () => call((w) => w.toggleMaximize());

/** Desktop window only: flags <html> for rounded corners, squared while maximized or fullscreen. */
export function initDesktopChrome(): () => void {
  if (!isTauri()) return () => {};
  const root = document.documentElement;
  root.dataset.desktop = "";
  root.dataset.window = WINDOW_STYLE;
  // No web view page menu (Reload, Inspect Element) on chrome; text fields and selectable content keep the text menu.
  // Dev builds keep it for Inspect Element.
  const onContextMenu = (e: MouseEvent) => {
    if (e.target instanceof Element && e.target.closest("input, textarea, [contenteditable='true'], [data-selectable]")) return;
    e.preventDefault();
  };
  const dev = (import.meta as { env?: { DEV?: boolean } }).env?.DEV;
  if (!dev) document.addEventListener("contextmenu", onContextMenu);
  let stopped = false;
  let unlisten: (() => void) | undefined;
  import("@tauri-apps/api/window")
    .then(async ({ getCurrentWindow }) => {
      const w = getCurrentWindow();
      const sync = async () => root.toggleAttribute("data-maximized", (await w.isMaximized()) || (await w.isFullscreen()));
      await sync();
      const off = await w.onResized(() => void sync());
      if (stopped) off();
      else unlisten = off;
    })
    .catch((e) => console.warn("window chrome failed", e));
  return () => {
    stopped = true;
    document.removeEventListener("contextmenu", onContextMenu);
    unlisten?.();
  };
}

/** What the desktop shell asks of the page: a menu item's command, or a file / magnet opened with TorrentX. */
export type ShellOpen = { magnet: string } | { name: string; base64: string };

export interface ShellTarget {
  command: (id: string) => void;
  open: (source: AddSource) => void;
}

/** A `.torrent` the shell read from disk, as the `File` the add flow takes. */
export function shellSource(open: ShellOpen): AddSource {
  if ("magnet" in open) return { kind: "uri", uri: open.magnet };
  const bytes = Uint8Array.from(atob(open.base64), (c) => c.charCodeAt(0));
  return { kind: "file", file: new File([bytes], open.name, { type: "application/x-bittorrent" }) };
}

let target: ShellTarget | null = null;
const pending: ((t: ShellTarget) => void)[] = [];
const send = (call: (t: ShellTarget) => void) => (target ? call(target) : pending.push(call));

// The shell calls these with `eval` (the page never calls the shell); calls before App mounts wait for it.
if (isTauri()) {
  const w = window as unknown as { __txCommand: (id: string) => void; __txOpen: (open: ShellOpen) => void };
  w.__txCommand = (id) => send((t) => t.command(id));
  w.__txOpen = (open) => send((t) => t.open(shellSource(open)));
}

/** App registers where shell requests go; queued ones run now. Returns the unregister function. */
export function setShellTarget(next: ShellTarget): () => void {
  target = next;
  for (const call of pending.splice(0)) call(next);
  return () => {
    if (target === next) target = null;
  };
}
