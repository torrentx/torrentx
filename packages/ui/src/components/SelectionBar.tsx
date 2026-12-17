import { X } from "lucide-react";
import { useUi } from "../lib/context";
import { COMMAND_FOR_ACTION, commandById, type Handlers, type TorrentAction } from "../lib/commands";
import { CommandIcon } from "./CommandIcon";

interface SelectionBarProps {
  count: number;
  allPaused: boolean;
  /** `selectionHandlers(selected)` from App: the same commands as the row menu, gated for the selection. */
  handlers: Handlers;
  onClear: () => void;
}

// The row menu's actions, in its order; pause / resume swap like the row's quick action.
const ACTIONS: TorrentAction[] = ["remove", "erase", "reveal", "tags", "relocate", "rename", "torrentFile", "magnet", "verify"];

/** Selection mode (Shift tapped, or a Shift / ⌘-click): a bar over the list with the row actions for every selected torrent. */
export function SelectionBar({ count, allPaused, handlers, onClear }: SelectionBarProps) {
  const { t } = useUi();
  const button = (action: TorrentAction) => {
    const id = COMMAND_FOR_ACTION[action];
    const h = handlers[id];
    const label = t(`action.${action}`);
    return (
      <button
        key={action}
        data-command={id}
        disabled={!!h?.disabled}
        onClick={() => h?.run()}
        title={h?.disabled ? `${label}: ${h.disabled}` : label}
        aria-label={label}
        className={`rounded-[7px] p-[6px] hover:bg-ui-surface-2 disabled:opacity-40 disabled:hover:bg-transparent ${action === "erase" ? "text-ui-red" : "text-ui-text-2 hover:text-ui-text"}`}
      >
        <CommandIcon name={commandById(id)?.icon ?? "Hash"} size={15} />
      </button>
    );
  };
  return (
    <div role="toolbar" aria-label={t("select.count", { n: count })} className="flex shrink-0 items-center gap-[8px] border-b border-ui-border bg-ui-chrome px-[16px] py-[6px] text-[12px]">
      {count === 0 ? (
        <span className="flex-1 text-ui-text-3">{t("select.hint")}</span>
      ) : (
        <>
          <span role="status" className="shrink-0 font-code font-semibold text-ui-accent">{t("select.count", { n: count })}</span>
          <span className="h-[16px] w-px bg-ui-border" />
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-[2px]">
            {button(allPaused ? "resume" : "pause")}
            {ACTIONS.map(button)}
          </div>
        </>
      )}
      <button onClick={onClear} title={t("select.clear")} aria-label={t("select.clear")} className="rounded-[7px] p-[6px] text-ui-text-3 hover:bg-ui-surface-2 hover:text-ui-text">
        <X size={14} />
      </button>
    </div>
  );
}
