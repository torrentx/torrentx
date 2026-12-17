import {
    ChevronLeft,
    Ellipsis,
    FilePlus,
    Funnel,
    ListFilter,
    LogOut,
    PanelLeftClose,
    PanelLeftOpen,
    Pause,
    Play,
    Rows3,
    Search,
    Settings,
    SquareTerminal
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { commandById } from "../lib/commands";
import { useUi } from "../lib/context";
import { IS_MAC, keyCaps, usableKeys } from "../lib/keymap";
import { isTauri } from "../lib/window";
import { KeyCaps } from "./KeyCaps";
import { WindowControlsSpace } from "./WindowControls";

interface TopBarProps {
  /**
   * On a page (torrent, settings): `← <back> ⌘[ / <root> / <name>` instead of the tab title and lens.
   * `root` defaults to `back`; `caption` replaces the back hint.
   */
  crumb?: { back: string; root?: string; name: string; caption?: string; onBack: () => void };
  /** Replaces the action buttons (the settings search). */
  trailing?: ReactNode;
  title: string;
  /** Opens Spotlight; the trigger sits in the middle of the bar (hidden where `trailing` brings its own search). */
  onOpenPalette: () => void;
  onAdd?: () => void;
  matchCount: number;
  /** Pause / resume eligible matches; only on tab pages (absent on a torrent or settings page). */
  pauseCount: number;
  resumeCount: number;
  onPauseAll?: () => void;
  onResumeAll?: () => void;
  /** Predicates in the active lens; null without a lens. */
  lensCount: number | null;
  sidebarCollapsed: boolean;
  onExpandSidebar: () => void;
  onCollapseSidebar: () => void;
  compact: boolean;
  onToggleDensity: () => void;
  filterBarOpen: boolean;
  onToggleFilterBar: () => void;
  terminalOpen: boolean;
  onToggleTerminal: () => void;
  onOpenSettings: () => void;
  onLogout?: () => void;
}

const action = "flex items-center gap-[10px] rounded-[10px] p-[10px] text-left text-[13px] disabled:opacity-40 sm:p-[8px]";
const nav = "shrink-0 rounded-[10px] p-[7px] text-ui-text-2 hover:bg-ui-surface-2";
const off = "text-ui-text-2 hover:bg-ui-surface-2";
const on = "bg-ui-accent-soft text-ui-accent";

// `data-tauri-drag-region="deep"`: the whole bar, texts included, drags the window and a double click
// maximizes it; Tauri leaves buttons and inputs alone.
export function TopBar({ crumb, trailing, title, onOpenPalette, onAdd, matchCount, onPauseAll, onResumeAll, pauseCount, resumeCount, lensCount, sidebarCollapsed, onExpandSidebar, onCollapseSidebar, compact, onToggleDensity, filterBarOpen, onToggleFilterBar, terminalOpen, onToggleTerminal, onOpenSettings, onLogout }: TopBarProps) {
  const { t } = useUi();
  const [more, setMore] = useState(false);
  const actions = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!more) return;
    const dismiss = (event: Event) => {
      if (!actions.current?.contains(event.target as Node)) setMore(false);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [more]);
  const paletteKey = usableKeys(commandById("palette.open")?.keys ?? [], isTauri())[0];
  // Equal side groups center Spotlight when there is room. The actions keep their
  // intrinsic width, so the title yields to them on smaller windows.
  const search = !trailing && (
    <button data-command="palette.open" onClick={onOpenPalette} title={t("sidebar.trigger")} aria-label={t("sidebar.trigger")} className="flex min-w-[36px] shrink-0 items-center gap-[8px] rounded-full px-[10px] py-[10px] text-ui-text-2 hover:bg-ui-surface-3 lg:bg-ui-surface-2 lg:px-[14px] lg:py-[8px] lg:text-ui-text-3 lg:w-[clamp(160px,24vw,340px)] lg:shrink">
      <Search size={16} className="shrink-0" />
      <span className="hidden min-w-0 flex-1 truncate whitespace-nowrap text-left text-[13px] lg:block">{t("sidebar.trigger")}</span>
      {paletteKey && <span className="hidden shrink-0 font-code text-[10px] lg:block">{keyCaps(paletteKey, IS_MAC).join(IS_MAC ? "" : "+")}</span>}
    </button>
  );
  return (
    <header data-tauri-drag-region="deep" className="flex min-h-[56px] select-none shrink-0 items-center gap-[4px] py-[8px] px-[10px] sm:gap-[10px] sm:px-[16px]">
      <div className="flex min-w-0 flex-1 items-center gap-[4px] sm:gap-[10px]">
        {sidebarCollapsed && <WindowControlsSpace side="left" />}
        <button
          data-command="sidebar.toggle"
          className={nav}
          onClick={sidebarCollapsed ? onExpandSidebar : onCollapseSidebar}
          title={t(sidebarCollapsed ? "sidebar.expand" : "sidebar.collapse")}
        >
          {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
        {crumb ? (
          <>
            <button data-command="nav.back" onClick={crumb.onBack} className="flex shrink-0 items-center gap-[7px] rounded-full bg-ui-surface-2 px-[11px] py-[9px] hover:bg-ui-surface-3" title={t("nav.back")}>
              <ChevronLeft size={14} className="text-ui-text-2" />
              <span className="hidden max-w-[130px] truncate text-[12px] font-medium text-ui-text md:inline">{crumb.back}</span>
              <span className="hidden lg:block"><KeyCaps binding={usableKeys(commandById("nav.back")?.keys ?? [], true)[0]} tone="text-ui-text-3" /></span>
            </button>
            <span className="flex min-w-0 flex-1 items-center gap-[6px] text-[12px]">
              <span className="hidden max-w-[120px] truncate text-ui-text-3 lg:inline">{crumb.root ?? crumb.back}</span>
              <span className="hidden shrink-0 font-code text-ui-text-3 lg:inline">/</span>
              <h1 className="truncate font-semibold text-ui-text" title={crumb.name}>
                {crumb.name}
              </h1>
            </span>
            {crumb.caption && <span className="hidden max-w-[33%] truncate text-[12px] text-ui-text-3 xl:block">{crumb.caption}</span>}
          </>
        ) : (
          <>
            <h1 className="min-w-0 truncate text-[17px] font-semibold tracking-[-0.02em] text-ui-text" title={title}>{title}</h1>
            {lensCount !== null && (
              <span className="flex shrink-0 items-center gap-[5px] rounded-full bg-ui-accent-soft px-[8px] py-[3px] font-code text-[11px] text-ui-accent">
                <Funnel size={11} />
                <span className="sm:hidden" aria-label={t("builder.hint", { n: matchCount })}>{matchCount}</span>
                <span className="hidden sm:inline">{t("top.lens", { n: lensCount })}</span>
              </span>
            )}
          </>
        )}
      </div>
      {search}
      {trailing ?? (
        <div className={`flex shrink-0 items-center gap-[3px] ${crumb ? "" : "lg:min-w-max lg:flex-1 lg:justify-end"}`}>
          {onAdd && (
            <button type="button" data-command="torrent.add" onClick={onAdd} title={t("list.addFile")} aria-label={t("list.addFile")}
              className="flex items-center gap-[7px] rounded-full bg-ui-accent p-[10px] text-[13px] font-semibold text-ui-bg hover:opacity-90 active:opacity-80 sm:p-[9px] xl:px-[14px] xl:py-[8px]">
              <FilePlus size={16} strokeWidth={2.2} />
              <span className="hidden xl:inline">{t("list.addFile")}</span>
            </button>
          )}
          <div
            ref={actions}
            className="relative"
            onKeyDown={(e) => {
              if (more && e.key === "Escape") {
                e.stopPropagation();
                setMore(false);
                trigger.current?.focus();
              }
            }}
          >
            <button ref={trigger} type="button" className={`${action} ${more ? on : off} sm:hidden`} aria-expanded={more} aria-label={t("detail.more")} onClick={() => setMore(!more)}>
              <Ellipsis size={16} />
            </button>
            <div
              className={`${more ? "flex" : "hidden"} gap-[3px] sm:flex sm:items-center max-sm:absolute max-sm:right-0 max-sm:top-full max-sm:z-40 max-sm:mt-[6px] max-sm:max-h-[70dvh] max-sm:w-[min(260px,72vw)] max-sm:flex-col max-sm:overflow-y-auto max-sm:rounded-[15px] max-sm:bg-ui-surface max-sm:p-[6px] max-sm:shadow-xl`}
              onClick={(event) => {
                if (more && (event.target as Element).closest("button")) {
                  setMore(false);
                  trigger.current?.focus();
                }
              }}
            >
              {onResumeAll && (
                <button data-command="tab.resumeAll" className={`${action} ${off} sm:ml-[5px]`} onClick={onResumeAll} disabled={!resumeCount} title={`${t("cmd.tab.resumeAll")} (${resumeCount})`}>
                  <Play size={16} className="shrink-0" />
                  <span className="sm:hidden">{t("cmd.tab.resumeAll")} ({resumeCount})</span>
                </button>
              )}
              {onPauseAll && (
                <button data-command="tab.pauseAll" className={`${action} ${off}`} onClick={onPauseAll} disabled={!pauseCount} title={`${t("cmd.tab.pauseAll")} (${pauseCount})`}>
                  <Pause size={16} className="shrink-0" />
                  <span className="sm:hidden">{t("cmd.tab.pauseAll")} ({pauseCount})</span>
                </button>
              )}
              {onPauseAll && <span className="mx-[5px] h-px bg-ui-border sm:h-[18px] sm:w-px" />}
              <button data-command="filterBar.toggle" className={`${action} ${filterBarOpen ? on : off}`} onClick={onToggleFilterBar} title={t("cmd.filterBar.toggle")} aria-pressed={filterBarOpen}>
                <ListFilter size={16} /><span className="sm:hidden">{t("cmd.filterBar.toggle")}</span>
              </button>
              <button data-command="density.toggle" className={`${action} ${compact ? on : off}`} onClick={onToggleDensity} title={t("top.density")} aria-pressed={compact}>
                <Rows3 size={16} /><span className="sm:hidden">{t("top.density")}</span>
              </button>
              <button data-command="terminal.toggle" className={`${action} ${terminalOpen ? on : off}`} onClick={onToggleTerminal} title={t("header.terminal")} aria-pressed={terminalOpen}>
                <SquareTerminal size={16} /><span className="sm:hidden">{t("header.terminal")}</span>
              </button>
            </div>
          </div>
          <button data-command="settings.open" className={`${action} ${off}`} onClick={onOpenSettings} title={t("header.settings")}>
            <Settings size={16} />
          </button>
          {onLogout && (
            <button data-command="auth.logout" className={`${action} ${off}`} onClick={onLogout} title={t("header.logout")}>
              <LogOut size={14} />
            </button>
          )}
        </div>
      )}
      <WindowControlsSpace side="right" />
    </header>
  );
}
