import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Maximize2, PanelBottomOpen } from "lucide-react";
import { useUi } from "../lib/context";
import { commandById, type Handlers } from "../lib/commands";
import { usableKeys } from "../lib/keymap";
import { SECTIONS, type Section } from "../lib/detail";
import { isTauri } from "../lib/window";
import { CommandIcon } from "./CommandIcon";
import { KeyCaps } from "./KeyCaps";

interface RowMenuProps {
  /** Where it opens (the pointer, or under the row's ⋯ button); kept inside the window. */
  x: number;
  y: number;
  /** `selectionHandlers` of the torrents it acts on: the right-clicked row, or the selection holding it. */
  handlers: Handlers;
  /** Every target is paused or stopped by an error: Resume instead of Pause. */
  stopped: boolean;
  hasCover: boolean;
  /** One torrent: the pane and page entries. */
  single: boolean;
  onPane: (section: Section) => void;
  onPage: () => void;
  onClose: () => void;
}

/** Row action → its short label (`action.*`); the command registry gives icon, key and why it is disabled. */
const GROUPS: [string, string][][] = [
  [
    ["sel.verify", "verify"],
    ["sel.reannounce", "reannounce"],
  ],
  [
    ["sel.tags", "tags"],
    ["sel.rename", "rename"],
    ["sel.relocate", "relocate"],
    ["sel.reveal", "reveal"],
  ],
  [
    ["sel.magnet", "magnet"],
    ["sel.copyHash", "copyHash"],
    ["sel.torrentFile", "torrentFile"],
    ["sel.removeCover", "removeCover"],
  ],
  [
    ["sel.remove", "remove"],
    ["sel.erase", "erase"],
  ],
];

const item = "flex w-full items-center gap-[8px] px-[10px] py-[6px] text-left text-[12px] text-ui-text-2 outline-none hover:bg-ui-surface-2 hover:text-ui-text focus-visible:bg-ui-surface-2 focus-visible:text-ui-text disabled:cursor-not-allowed disabled:opacity-40";
const Divider = () => <div className="my-[4px] border-t border-ui-border" />;

/** The row menu (right click or ⋯): every action the torrent page offers, plus a jump to each of its sections. */
export function RowMenu({ x, y, handlers, stopped, hasCover, single, onPane, onPage, onClose }: RowMenuProps) {
  const { t } = useUi();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y });

  // Kept inside the window: flips left/up when it would run off the edge.
  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const left = x + box.width > window.innerWidth - 8 ? Math.max(8, x - box.width) : x;
    const top = y + box.height > window.innerHeight - 8 ? Math.max(8, window.innerHeight - 8 - box.height) : y;
    setPos({ left, top });
    ref.current?.querySelector<HTMLElement>("button:not([disabled])")?.focus();
  }, [x, y]);

  useEffect(() => {
    const outside = (e: Event) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", outside, true);
    document.addEventListener("scroll", outside, true);
    window.addEventListener("resize", onClose);
    window.addEventListener("blur", onClose);
    return () => {
      document.removeEventListener("mousedown", outside, true);
      document.removeEventListener("scroll", outside, true);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" || e.key === "Tab") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    e.stopPropagation();
    const items = [...(ref.current?.querySelectorAll<HTMLElement>("button:not([disabled])") ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    items[(at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
  };

  const desktop = isTauri();
  const run = (fn: () => void) => () => {
    onClose();
    fn();
  };
  const command = (id: string, word: string): ReactNode => {
    const h = handlers[id];
    const def = commandById(id);
    if (!h || h.unavailable || !def) return null;
    const key = usableKeys(def.keys, desktop)[0];
    return (
      <button key={id} role="menuitem" data-command={id} className={`${item} ${id === "sel.erase" ? "!text-ui-red hover:!bg-ui-red-soft" : ""}`} disabled={!!h.disabled} title={h.disabled ?? undefined} onClick={run(() => h.run())}>
        <CommandIcon name={def.icon} size={14} />
        <span className="flex-1">{t(`action.${word}`)}</span>
        {key && <KeyCaps binding={key} tone="text-ui-text-3" />}
      </button>
    );
  };

  return createPortal(
    <div
      ref={ref}
      role="menu"
      aria-label={t("detail.more")}
      onKeyDown={onKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-[70] w-[250px] origin-top-left animate-pop-in overflow-hidden rounded-[10px] border border-ui-border-strong bg-ui-surface py-[4px] font-ui shadow-xl"
      style={pos}
    >
      {single && (
        <>
          <button role="menuitem" className={item} onClick={run(() => onPane("files"))}>
            <PanelBottomOpen size={14} /> <span className="flex-1">{t("action.showPane")}</span>
          </button>
          <button role="menuitem" className={item} onClick={run(onPage)}>
            <Maximize2 size={14} /> <span className="flex-1">{t("pane.expand")}</span>
          </button>
          <div className="flex flex-wrap gap-[4px] px-[10px] pb-[4px] pt-[2px]">
            {SECTIONS.map((s) => (
              <button key={s} role="menuitem" className="rounded-[6px] border border-ui-border px-[7px] py-[3px] text-[11px] text-ui-text-2 outline-none hover:bg-ui-surface-2 hover:text-ui-text focus-visible:border-ui-accent" onClick={run(() => onPane(s))}>
                {t(`detail.section.${s}`)}
              </button>
            ))}
          </div>
          <Divider />
        </>
      )}
      {stopped ? command("sel.resume", "resume") : command("sel.pause", "pause")}
      {GROUPS.map((group, i) => (
        <div key={i}>
          <Divider />
          {group.filter(([id]) => id !== "sel.removeCover" || hasCover).map(([id, word]) => command(id, word))}
        </div>
      ))}
    </div>,
    document.body,
  );
}
