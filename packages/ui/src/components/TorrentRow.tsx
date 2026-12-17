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
const tagClass = "rounded-[6px] bg-ui-surface-2 px-[7px] py-[2px] text-[11px] text-ui-text-2";
function rateCell(column: "down" | "up", value: number) {
  return (
    <div key={column} className={`${COLUMNS[column]} text-[12px] tabular-nums`}>
      {value > 0 ? (
        <span className="inline-flex items-center gap-[4px] align-middle">
          {column === "down" ? <ArrowDown size={11} className="text-ui-green" /> : <ArrowUp size={11} className="text-ui-cyan" />}
          <span className={column === "down" ? "text-ui-text" : "text-ui-text-2"}>{rate(value).trim()}</span>
        </span>
      ) : (
        <span className="text-ui-text-3">—</span>
      )}
    </div>
  );
}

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
  const meta = reason ?? t("row.added", { when: age(torrent.addedAt) });
  const pct = torrent.progress * 100;
  const label = percent(torrent.progress);

  const cells: Record<Column, ReactElement<{ style?: CSSProperties }>> = {
    name: (
        <div key="name" className={`${COLUMNS.name} flex flex-col gap-[2px]`}>
          <span className="truncate text-[13px] font-medium text-ui-text" title={torrent.name} dir="auto">
            {torrent.name}
          </span>
          <span className="truncate text-[11px] text-ui-text-2 first-letter:uppercase [@container(min-width:640px)]:hidden">
            {t(`state.${state}`)}
            {torrent.downloadRate > 0 ? ` · ↓ ${rate(torrent.downloadRate).trim()}` : torrent.uploadRate > 0 && ` · ↑ ${rate(torrent.uploadRate).trim()}`}
          </span>
          {!compact && (
            <span className={`hidden truncate text-[11px] [@container(min-width:640px)]:block [@container(min-width:1120px)]:first-letter:uppercase ${torrent.status === "error" ? "text-ui-red" : "text-ui-text-3"}`} title={meta}>
              {torrent.tracker && <span className="[@container(min-width:1120px)]:hidden">{torrent.tracker} · </span>}
              {meta}
            </span>
          )}
        </div>
    ),
    size: (
        <div key="size" className={`${COLUMNS.size} text-[12px] tabular-nums text-ui-text-2`}>{bytes(torrent.size)}</div>
    ),
    progress: (
        <div key="progress" className={COLUMNS.progress}>
          <div className="flex items-center gap-[8px]">
            <div className="h-[5px] min-w-0 flex-1 overflow-hidden rounded-full bg-ui-surface-3">
              <div className={`h-full rounded-full transition-[width,background-color] duration-[1500ms] ease-linear motion-reduce:transition-none ${style.dot}`} style={{ width: `${pct}%` }} />
            </div>
            <span className="w-[36px] shrink-0 text-right text-[11px] font-medium tabular-nums text-ui-text-2">{label}</span>
          </div>
        </div>
    ),
    down: rateCell("down", torrent.downloadRate),
    up: rateCell("up", torrent.uploadRate),
    peers: (
        <div key="peers" className={`${COLUMNS.peers} text-[12px] tabular-nums text-ui-text-2`}>{torrent.peers}</div>
    ),
    ratio: (
        <div key="ratio" className={`${COLUMNS.ratio} text-[12px] tabular-nums text-ui-text-2`}>{torrent.ratio == null ? "—" : torrent.ratio.toFixed(2)}</div>
    ),
    state: (
        <div key="state" className={COLUMNS.state}>
          <span className={`block truncate text-[12px] font-medium first-letter:uppercase ${style.text}`} title={t(`state.${state}`)}>{t(`state.${state}`)}</span>
        </div>
    ),
    tags: (
        <div key="tags"
          data-tags-cell
          className={`${COLUMNS.tags} group/tags cursor-pointer items-center gap-[4px] overflow-hidden whitespace-nowrap`}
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
        <div key="tracker" className={`${COLUMNS.tracker} truncate text-[12px] tabular-nums text-ui-text-3`} title={torrent.tracker ?? undefined}>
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
      className={`group relative isolate flex w-full cursor-pointer select-none items-center gap-[10px] rounded-[10px] border px-[9px] ${compact ? "py-[5px]" : "py-[8px]"} ${isSelected ? "bg-ui-accent-soft" : "hover:bg-ui-surface-2"} ${isCursor ? "border-ui-accent" : "border-transparent"}`}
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
          <div className={`absolute inset-0 ${isSelected ? "bg-ui-accent-soft/90" : "bg-ui-bg/90 group-hover:bg-ui-surface-2/90"}`} />
        </div>
      )}
      {graph && (
        <svg className="pointer-events-none absolute inset-0 -z-10 h-full w-full overflow-hidden rounded-[10px]" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <path d={graph.down} className="fill-ui-green/5" />
          <path d={graph.up} className="fill-none stroke-ui-cyan/30" vectorEffect="non-scaling-stroke" />
        </svg>
      )}
      <span className={`h-[7px] w-[7px] shrink-0 rounded-full [@container(min-width:640px)]:hidden transition-colors duration-300 ${style.dot}`} />
      {order.map((column) => (widths[column] ? cloneElement(cells[column], { style: { ...widthStyle(column, widths), overflow: "hidden", textOverflow: "ellipsis" } }) : cells[column]))}
      {widths.name !== undefined && <span className="flex-1" />}
      <span aria-hidden className="w-[14px] shrink-0" />
      {/* Quick actions float over the row's right end; data columns never move. */}
      <div
        className={`hidden group-hover:flex absolute right-[10px] items-center gap-[2px] rounded-[10px] bg-ui-surface px-[4px] py-[3px] shadow-md`}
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
