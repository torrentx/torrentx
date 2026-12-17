import { useRef, useState, type PointerEvent, type ReactNode } from "react";
import { usePointerDrag } from "../lib/usePointerDrag";
import { useUi } from "../lib/context";

const KEY = "tx.paneHeight";
const MIN = 160;
/** Rows the list keeps above a dragged-up pane. */
const LIST_MIN = 120;

function stored(): number | null {
  try {
    const n = Number(localStorage.getItem(KEY));
    return n >= MIN ? n : null;
  } catch {
    return null;
  }
}

/** The torrent under the list: a drag handle on top sets its height, remembered per browser. */
export function DetailPane({ children }: { children: ReactNode }) {
  const { t } = useUi();
  const [height, setHeight] = useState<number | null>(stored);
  const box = useRef<HTMLDivElement>(null);
  const capture = usePointerDrag();
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    const parent = box.current?.parentElement?.getBoundingClientRect();
    if (!parent) return;
    capture(e, () => {
      const max = Math.max(parent.height - LIST_MIN, MIN);
      let next = height;
      return {
        move: (event) => {
          next = Math.round(Math.min(Math.max(parent.bottom - event.clientY, MIN), max));
          setHeight(next);
        },
        end: (committed) => {
          if (!committed) return setHeight(height);
          try {
            if (next) localStorage.setItem(KEY, String(next));
          } catch {
            // Private window: the height lasts this session.
          }
        },
      };
    });
  };

  return (
    <div ref={box} className="flex shrink-0 animate-pane-open flex-col border-t border-ui-border" style={{ height: height ?? "45%", minHeight: MIN, maxHeight: `calc(100% - ${LIST_MIN}px)` }}>
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label={t("pane.resize")}
        className="h-[5px] shrink-0 -translate-y-[3px] cursor-row-resize touch-none hover:bg-ui-accent-line"
        onPointerDown={onDown}
        onDoubleClick={() => {
          setHeight(null);
          try { localStorage.removeItem(KEY); } catch { /* Session only. */ }
        }}
      />
      <div className="-mt-[5px] flex min-h-0 flex-1 flex-col">{children}</div>
    </div>
  );
}
