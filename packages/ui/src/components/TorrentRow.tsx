import { cloneElement, useRef, type CSSProperties, type MouseEvent as ReactMouseEvent, type ReactElement } from "react";
import { ArrowDown, ArrowUp, Folder, MoreVertical, Pause, Play, Plus, Trash2 } from "lucide-react";
import { api, type Torrent } from "@torrentx/api-client";
import { useRowCover } from "./detail/useCover";
import { useUi } from "../lib/context";
import { graphPaths, isActive, type Sample } from "../lib/activity";
import { COLUMNS, widthStyle, type Column, type ColumnWidths } from "../lib/columns";
import { age, bytes, percent, rate, isStopped, rowState, STATE_STYLE } from "../lib/format";
import type { TorrentAction } from "../lib/commands";

interface TorrentProps {
  torrent: Torrent;
  isSelected: boolean;
  /** The keyboard row cursor. */
  isCursor: boolean;
  onClick: (e: ReactMouseEvent) => void;
  onDoubleClick: () => void;
  onAction: (action: TorrentAction) => void;
  /** Right click, or the ⋯ button: the row menu at this point. */
  onMenu: (x: number, y: number) => void;
  /** Dense rows: one line, no secondary line. */
  compact: boolean;
  /** Recent activity; drawn behind the row while downloading or seeding. */
  samples?: Sample[];
  /** Column order, the same as the header's. */
  order: Column[];
  /** Dragged widths, the same as the header's. */
  widths: ColumnWidths;
}

const MAX_TAGS = 2;
const tagClass = "rounded-[5px] border border-ui-border bg-ui-surface-2 px-[6px] py-[2px] font-code text-[10px] text-ui-text-2";
const idle = <span className="text-ui-text-3">—</span>;

export function TorrentRow({ torrent, isSelected, isCursor, onClick, onDoubleClick, onAction, onMenu, compact, samples, order, widths }: TorrentProps) {
  const { t } = useUi();
  const rowRef = useRef<HTMLDivElement>(null);
  useRowCover(torrent, rowRef);

  const isPaused = isStopped(torrent);
  const state = rowState(torrent);
  const style = STATE_STYLE[state];
  const graph = isActive(torrent) && samples && samples.length >= 2 ? graphPaths(samples) : null;
  // The state reason replaces the added age while the state needs explaining.
  const reason =
    torrent.status === "error"
      ? (torrent.error ?? t("status.error"))
      : torrent.status === "checking"
        ? t("row.checking")
        : isPaused
          ? t("row.paused")
          : null;
  const meta = [torrent.tracker, reason ?? t("row.added", { when: age(torrent.addedAt) })].filter(Boolean).join(" · ");
  const pct = torrent.progress * 100;
  const label = percent(torrent.progress);
  const moving = (n: number) => n > 0;

  const cells: Record<Column, ReactElement<{ style?: CSSProperties }>> = {
    name: (
        <div key="name" className={`${COLUMNS.name} flex flex-col gap-[2px]`}>
          <span className="truncate text-[13px] font-medium text-ui-text" title={torrent.name}>
            {torrent.name}
          </span>
          {!compact && (
            <span className={`truncate font-code text-[10px] ${torrent.status === "error" ? "text-ui-red" : "text-ui-text-3"}`} title={meta}>
              {meta}
            </span>
          )}
        </div>
    ),
    size: (
        <div key="size" className={`${COLUMNS.size} font-code text-[11px] text-ui-text-2`}>{bytes(torrent.size)}</div>
    ),
    progress: (
        <div key="progress" className={COLUMNS.progress}>
          {/* The figure sits in the bar: track-coloured text over the track, and a copy clipped to the fill in the page colour. */}
          <div className="relative h-[16px] w-full overflow-hidden rounded-[4px] bg-ui-surface-3 font-code text-[10px] leading-[16px]">
            <div className={`absolute inset-y-0 left-0 transition-[width,background-color] duration-[1500ms] ease-linear motion-reduce:transition-none ${style.dot}`} style={{ width: `${pct}%` }} />
            <span className="absolute inset-0 text-center text-ui-text transition-[clip-path] duration-[1500ms] ease-linear motion-reduce:transition-none" style={{ clipPath: `inset(0 0 0 ${pct}%)` }}>
              {label}
            </span>
            <span
              aria-hidden
              className="absolute inset-0 text-center text-ui-bg transition-[clip-path] duration-[1500ms] ease-linear motion-reduce:transition-none"
              style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}
            >
              {label}
            </span>
          </div>
        </div>
    ),
    down: (
        <div key="down" className={`${COLUMNS.down} flex items-center justify-end gap-[4px] font-code text-[11px]`}>
          {moving(torrent.downloadRate) ? (
            <>
              <ArrowDown size={11} className="text-ui-green" />
              <span className="text-ui-text">{rate(torrent.downloadRate).trim()}</span>
            </>
          ) : (
            idle
          )}
        </div>
    ),
    up: (
        <div key="up" className={`${COLUMNS.up} flex items-center justify-end gap-[4px] font-code text-[11px]`}>
          {moving(torrent.uploadRate) ? (
            <>
              <ArrowUp size={11} className="text-ui-cyan" />
              <span className="text-ui-text-2">{rate(torrent.uploadRate).trim()}</span>
            </>
          ) : (
            idle
          )}
        </div>
    ),
    peers: (
        <div key="peers" className={`${COLUMNS.peers} font-code text-[11px] text-ui-text-2`}>{torrent.peers}</div>
    ),
    ratio: (
        <div key="ratio" className={`${COLUMNS.ratio} font-code text-[11px] text-ui-text-2`}>{torrent.ratio == null ? "—" : torrent.ratio.toFixed(2)}</div>
    ),
    state: (
        <div key="state" className={COLUMNS.state}>
          <span className={`inline-block rounded-[6px] px-[7px] py-[3px] font-code text-[10px] transition-colors duration-300 ${style.badge}`}>{t(`state.${state}`)}</span>
        </div>
    ),
    tags: (
        <div key="tags"
          data-tags-cell
          className={`${COLUMNS.tags.replace("xl:block", "xl:flex")} group/tags cursor-pointer items-center gap-[4px] overflow-hidden whitespace-nowrap`}
          title={[torrent.category, ...torrent.tags].filter(Boolean).join(", ") || t("action.tags")}
          onClick={(e) => {
            e.stopPropagation();
            onAction("tags");
          }}
        >
          {torrent.category && (
            <span className={`${tagClass} flex items-center gap-[3px] !text-ui-amber`}>
              <Folder size={9} /> {torrent.category}
            </span>
          )}
          {torrent.category === null && torrent.tags.length === 0 && (
            <span className="hidden items-center gap-[3px] font-code text-[10px] text-ui-text-3 group-hover/tags:flex">
              <Plus size={10} /> {t("picker.add")}
            </span>
          )}
          {torrent.tags.slice(0, MAX_TAGS).map((tag) => (
            <span key={tag} className={tagClass}>
              {tag}
            </span>
          ))}
          {torrent.tags.length > MAX_TAGS && <span className={tagClass}>+{torrent.tags.length - MAX_TAGS}</span>}
        </div>
    ),
    tracker: (
        <div key="tracker" className={`${COLUMNS.tracker} truncate font-code text-[11px] text-ui-text-3`} title={torrent.tracker ?? undefined}>
          {torrent.tracker ?? "—"}
        </div>
    ),
  };

  return (
    <div
      ref={rowRef}
      id={`tx-row-${torrent.id}`}
      data-row={torrent.id}
      role="option"
      aria-selected={isSelected}
      className={`group relative isolate flex w-full cursor-pointer select-none items-center gap-[10px] rounded-[10px] border px-[10px] ${compact ? "py-[5px]" : "py-[9px]"} ${isSelected ? "bg-ui-surface-2" : "hover:bg-ui-surface"} ${isCursor ? "border-ui-border-strong" : isSelected ? "border-ui-border" : "border-transparent"}`}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      onContextMenu={(e) => {
        e.preventDefault();
        onMenu(e.clientX, e.clientY);
      }}
    >
      {torrent.cover && (
        // The cover, dimmed with the background the row has in each state so the cells keep their contrast.
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[10px]">
          <img key={torrent.cover} src={api.coverUrl(torrent.id, torrent.cover)} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} className="h-full w-full object-cover [mask-image:linear-gradient(to_right,black,transparent_55%)]" />
          <div className={`absolute inset-0 ${isSelected ? "bg-ui-surface-2/90" : "bg-ui-bg/90 group-hover:bg-ui-surface/90"}`} />
        </div>
      )}
      {graph && (
        <svg className="pointer-events-none absolute inset-0 -z-10 h-full w-full overflow-hidden rounded-[10px]" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <path d={graph.down} className="fill-ui-green/5" />
          <path d={graph.up} className="fill-none stroke-ui-cyan/30" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      <span className={`h-[7px] w-[7px] shrink-0 rounded-full transition-colors duration-300 ${style.dot}`} />
      {order.map((column) => (widths[column] ? cloneElement(cells[column], { style: { ...widthStyle(column, widths), overflow: "hidden", textOverflow: "ellipsis" } }) : cells[column]))}
      {widths.name !== undefined && <span className="flex-1" />}
      <span aria-hidden className="w-[14px] shrink-0" />
      {/* Quick actions float over the row's right end; data columns never move. */}
      <div
        className={`hidden group-hover:flex absolute right-[10px] items-center gap-[2px] rounded-[8px] border border-ui-border bg-ui-surface px-[4px] py-[3px] shadow-lg`}
        onClick={(e) => e.stopPropagation()}
      >
        <button data-command={isPaused ? "sel.resume" : "sel.pause"} className="rounded-[6px] p-[5px] text-ui-text-2 hover:bg-ui-surface-2 hover:text-ui-text" title={isPaused ? t("action.resume") : t("action.pause")} onClick={() => onAction(isPaused ? "resume" : "pause")}>
          {isPaused ? <Play size={14} /> : <Pause size={14} />}
        </button>
        <button data-command="sel.remove" className="rounded-[6px] p-[5px] text-ui-text-2 hover:bg-ui-surface-2 hover:text-ui-text" title={t("action.remove")} onClick={() => onAction("remove")}>
          <Trash2 size={14} />
        </button>
        <button
          className="rounded-[6px] p-[5px] text-ui-text-2 hover:bg-ui-surface-2 hover:text-ui-text"
          aria-label={t("detail.more")}
          aria-haspopup="menu"
          onClick={(e) => {
            const box = e.currentTarget.getBoundingClientRect();
            onMenu(box.right, box.bottom + 4);
          }}
        >
          <MoreVertical size={14} />
        </button>
      </div>
    </div>
  );
}
