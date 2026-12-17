import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent } from "react";
import { Edit3, FolderInput, Maximize2, X } from "lucide-react";
import { api, ApiError, type Health, type Tab, type TabPatch, type Torrent } from "@torrentx/api-client";
import { evaluate, parse, sortKeys } from "@torrentx/query";
import { DEFAULT_PREFS, makeUi, UiContext } from "../lib/context";
import { useCapabilities, useSettings, useStats, useTabs, useTorrents } from "../lib/hooks";
import { canonical, clickSort, combine, combinedQuery, fuzzyNode, hasLens, NO_LENS, predicateCount, scopeOf, sections, torrentMatches, visibleSelection, type Lens } from "../lib/lens";
import { COMMAND_FOR_ACTION, COMMANDS, type Handler, type Handlers, type TorrentAction } from "../lib/commands";
import { commandFor, IS_MAC, useKeymap } from "../lib/keymap";
import { useBrowserNotifications } from "../lib/notify";
import { COLUMN_ORDER, columnOrder, columnWidths, type Column, type ColumnWidths } from "../lib/columns";
import { ALL_TAB, BUILT_IN_TABS, useRoute, type View } from "../lib/route";
import type { SettingsSection } from "../lib/settings";
import { useApplyPrefs } from "../lib/theme";
import { useUpdateCheck } from "../lib/updates";
import { usePoll } from "../lib/usePoll";
import { isStopped } from "../lib/format";
import type { Section } from "../lib/detail";
import { DetailPane } from "./DetailPane";
import { RowMenu } from "./RowMenu";
import { initDesktopChrome, isTauri, setShellTarget } from "../lib/window";
import type { AddSource } from "../lib/addFlow";
import { FilterBar, type SaveDraft } from "./FilterBar";
import { Shell } from "./Shell";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { TorrentList } from "./TorrentList";
import { SelectionBar } from "./SelectionBar";
import { Terminal } from "./Terminal";
import { StatusBar } from "./StatusBar";
import { SettingsSearch } from "./settings/SettingsSearch";
import { RemoveDialog, type Restorable } from "./RemoveDialog";
import { PromptDialog } from "./Modal";
import { TagPicker } from "./TagPicker";
import { Login } from "./Login";
import { Palette } from "./Palette";
import { ShortcutSheet } from "./ShortcutSheet";

// Loaded on first use: the list view ships without the detail page, player and settings code.
/** Matches `.animate-sink-out` in apps/web/src/index.css. */
const PALETTE_EXIT_MS = 130;
const loadDetail = () => import("./detail/DetailPage");
const loadSettings = () => import("./settings/SettingsPage");
const DetailPage = lazy(() => loadDetail().then((m) => ({ default: m.DetailPage })));
const SettingsPage = lazy(() => loadSettings().then((m) => ({ default: m.SettingsPage })));
// Fetched once the app is idle, so opening a torrent or settings never shows an empty page while its chunk loads.
// Safari / WKWebView has no requestIdleCallback: a timeout stands in.
const idle = (fn: () => void) => ("requestIdleCallback" in window ? window.requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 1500));
if (typeof window !== "undefined") idle(() => void loadSettings().then(loadDetail).catch(() => {}));

/** Below this width the sidebar is an overlay drawer, closed by default. */
const NARROW = "(max-width: 767px)";
const isNarrow = () => typeof window !== "undefined" && window.matchMedia(NARROW).matches;

const NO_TABS: Tab[] = [];
const DENSITY_KEY = "tx-density";
const COLUMNS_KEY = "tx-columns";
const WIDTHS_KEY = "tx-column-widths";
const FILTER_BAR_KEY = "tx-filter-bar";
const UNDO_SAVE_MS = 6000;

const isUnauthorized = (e: unknown) => e instanceof ApiError && e.kind === "unauthorized";

type Prompt = { kind: "relocate" | "rename"; torrents: Torrent[] };

const LIST_KEYS = COMMANDS.filter((def) => def.local && def.group === "list");
const DESKTOP = isTauri();

async function downloadTorrentFile(t: Torrent) {
  const res = await fetch(api.torrentFileUrl(t.id), { credentials: "same-origin" });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new ApiError(data?.error?.kind ?? "internal", data?.error?.message ?? res.statusText, res.status);
  }
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = `${t.name}.torrent`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function App() {
  const [health, setHealth] = useState<Health | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  // Log out from this window: the sign-in screen then says nothing about an expired session.
  const [loggedOut, setLoggedOut] = useState(false);
  const signOut = () =>
    void api.logout().finally(() => {
      setLoggedOut(true);
      setNeedsLogin(true);
    });
  const [notice, setNotice] = useState<string | null>(null);
  const { view, tabId, navigate, openTorrent, openSettings, setLeaveGuard } = useRoute();
  const detailView = view.kind === "torrent" ? view : null;
  const settingsView = view.kind === "settings" ? view : null;
  // Torrent and settings pages hide the list (kept mounted, so back finds the same scroll and lens).
  const pageView = detailView ?? settingsView;
  // Where settings was opened from, for its back button; null when the app started on a settings address.
  const settingsFrom = useRef<View | null>(null);
  const [focusRow, setFocusRow] = useState<string | null>(null);
  const clearFocusRow = useCallback(() => setFocusRow(null), []);
  const openedFromList = useRef(false);
  // The lens: ephemeral, per tab, in memory. On built-in tabs only "Save as tab" writes it anywhere.
  const [lens, setLensState] = useState<Lens>(NO_LENS);
  // `tab`: the query a user tab had before a filter-bar edit rewrote it, so undo can put it back.
  const [undo, setUndo] = useState<{ lens: Lens; tab?: { id: string; query: string } }[]>([]);
  const [snapshots, setSnapshots] = useState<Record<string, Lens>>({});
  const [saveOpen, setSaveOpen] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [saved, setSaved] = useState<{ tab: Tab; from: string; lens: Lens } | null>(null);
  // Hidden by default: the top bar carries search and the tab title; ⌘B or the panel button shows it.
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [compact, setCompact] = useState(() => localStorage.getItem(DENSITY_KEY) === "compact");
  // Column order: a per-viewer convenience, so browser storage.
  const [columns, setColumnsState] = useState<Column[]>(() => {
    try {
      return columnOrder(JSON.parse(localStorage.getItem(COLUMNS_KEY) ?? "null"));
    } catch {
      return COLUMN_ORDER;
    }
  });
  const setColumns = (order: Column[]) => {
    setColumnsState(order);
    try {
      localStorage.setItem(COLUMNS_KEY, JSON.stringify(order));
    } catch {
      // kept for this session only
    }
  };
  const [widths, setWidthsState] = useState<ColumnWidths>(() => {
    try {
      return columnWidths(JSON.parse(localStorage.getItem(WIDTHS_KEY) ?? "null"));
    } catch {
      return {};
    }
  });
  const setWidths = (next: ColumnWidths) => {
    setWidthsState(next);
    try {
      localStorage.setItem(WIDTHS_KEY, JSON.stringify(next));
    } catch {
      // kept for this session only
    }
  };
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [filterCollapsed, setFilterCollapsedState] = useState(() => localStorage.getItem(FILTER_BAR_KEY) === "collapsed");
  const setFilterCollapsed = (collapsed: boolean) => {
    localStorage.setItem(FILTER_BAR_KEY, collapsed ? "collapsed" : "open");
    setFilterCollapsedState(collapsed);
  };
  // Selection (many rows), the keyboard row cursor, and the torrent whose details are open.
  const [picked, setSelection] = useState<string[]>([]);
  // Selection mode: the bar over the list is open and clicks pick rows instead of opening them.
  const [selectMode, setSelectMode] = useState(false);
  const [cursorId, setCursor] = useState<string | null>(null);
  /** The pane under the list (its section), or null when closed. It shows the cursor row, so ↑/↓ move it. */
  const [pane, setPane] = useState<Section | null>(null);
  /** The row menu: where, and the torrents it acts on. */
  const [rowMenu, setRowMenu] = useState<{ x: number; y: number; ids: string[] } | null>(null);
  const closeRowMenu = useCallback(() => setRowMenu(null), []);
  // The one panel: Spotlight / palette (`input` ">" = commands), optionally opened in its add flow.
  const [palette, setPalette] = useState<{ input: string; add?: AddSource } | null>(null);
  // Closing plays the palette's exit, then unmounts it; opening again meanwhile cancels the close.
  const [paletteClosing, setPaletteClosing] = useState(false);
  const closePalette = () => setPaletteClosing(true);
  useEffect(() => setPaletteClosing(false), [palette]);
  // Several files opened with TorrentX at once: each gets the add flow in turn.
  const addQueue = useRef<AddSource[]>([]);
  const paletteOpen = useRef(false);
  paletteOpen.current = palette !== null;
  useEffect(() => {
    if (palette === null && addQueue.current.length) setPalette({ input: "", add: addQueue.current.shift() });
  }, [palette]);
  useEffect(() => {
    if (!paletteClosing) return;
    const id = setTimeout(() => setPalette(null), PALETTE_EXIT_MS);
    return () => clearTimeout(id);
  }, [paletteClosing]);
  const pickRef = useRef<HTMLInputElement>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [renameRequest, setRenameRequest] = useState(0);
  const [removing, setRemoving] = useState<{ torrents: Torrent[]; erase: boolean } | null>(null);
  /** Torrents just removed with their data kept; "Undo" adds them back. */
  const [removed, setRemoved] = useState<Restorable[]>([]);
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [picker, setPicker] = useState<{ torrents: Torrent[]; anchor: DOMRect | null } | null>(null);
  const [terminalOpen, setTerminalOpen] = useState(false);

  /** Polling failures: only 401 matters globally, the rest is shown where the data is used. */
  // A poll sent while new credentials were being applied can come back 401 although the new session
  // cookie is already set: ask once more before showing the login form.
  const onPollError = useCallback((e: unknown) => {
    if (!isUnauthorized(e)) return;
    api.stats().catch((again: unknown) => {
      if (isUnauthorized(again)) setNeedsLogin(true);
    });
  }, []);
  /** Action failures: 401 → login form, everything else → notice. */
  const handleError = useCallback((e: unknown) => {
    if (isUnauthorized(e)) setNeedsLogin(true);
    else setNotice(e instanceof Error ? e.message : String(e));
  }, []);

  const refreshHealth = useCallback(() => api.health().then(setHealth, onPollError), [onPollError]);
  usePoll(refreshHealth, 10_000);

  const live = { enabled: !needsLogin, onError: onPollError };
  const torrents = useTorrents(live);
  const stats = useStats(live);
  const tabs = useTabs(live);
  const settings = useSettings(live);
  const caps = useCapabilities(health?.engine, live);

  // Over the defaults, so a server from before a preference existed (e.g. `appearance`) cannot break the UI.
  const loaded = settings.data?.preferences;
  const prefs = useMemo(() => ({ ...DEFAULT_PREFS, ...loaded }), [loaded]);
  // `covers` is absent on a server from before covers existed.
  const coverLookup = settings.data?.covers?.onlineLookup === true;
  const ui = useMemo(() => makeUi(prefs, caps.data, coverLookup, compact, !filterCollapsed), [prefs, caps.data, coverLookup, compact, filterCollapsed]);
  const { t } = ui;
  useApplyPrefs(prefs);
  useEffect(() => initDesktopChrome(), []);
  useBrowserNotifications(torrents.data, prefs.notifications, t);
  const updates = useUpdateCheck(prefs.checkForUpdates && !needsLogin, health?.version);

  // Only a successful list response can establish an empty library.
  const engineError = torrents.error ? torrents.error.message.trim() || t("list.loadFailed") : null;
  const list = useMemo(() => (engineError ? [] : (torrents.data ?? [])), [engineError, torrents.data]);
  const tabList = tabs.data?.tabs ?? NO_TABS;

  const parsed = useMemo(() => new Map(tabList.map((tab) => [tab.id, parse(tab.query)])), [tabList]);
  const { counts, errors } = useMemo(() => {
    const now = Date.now() / 1000;
    const counts: Record<string, number> = {};
    const errors: Record<string, string> = {};
    for (const tab of tabList) {
      const { ast, error } = parsed.get(tab.id)!;
      // An unparseable tab lists nothing.
      counts[tab.id] = ast ? list.filter((row) => evaluate(ast, row, now)).length : 0;
      if (error) errors[tab.id] = error.message;
    }
    return { counts, errors };
  }, [tabList, parsed, list]);

  const activeTab = tabList.find((tab) => tab.id === tabId);
  // Until the tabs load, the list shows everything rather than an error.
  const everything = useMemo(() => parse(""), []);
  const tabParsed = (activeTab && parsed.get(activeTab.id)) || everything;
  // The tab query as the filter bar shows it: saved, or edited for this visit (never written back).
  const scopeParsed = useMemo(() => (lens.scope !== undefined ? parse(lens.scope) : null), [lens.scope]);
  const tabAst = scopeParsed ? scopeParsed.ast : tabParsed.ast;
  const fuzzy = useMemo(() => fuzzyNode(lens.fuzzy), [lens.fuzzy]);
  const lensAst = useMemo(() => parse(lens.query).ast, [lens.query]);
  const { matches: visible, sort } = useMemo(
    () => torrentMatches(list, tabAst, lensAst, fuzzy),
    [list, tabAst, lensAst, fuzzy],
  );
  const lensCount = hasLens(lens) ? predicateCount(scopeOf(lens, activeTab?.query ?? "")) + predicateCount(lens.query) + (fuzzy ? 1 : 0) : null;
  const inTab = (activeTab && counts[activeTab.id]) ?? list.length;
  const tabLabel = (tab: Tab) => tab.name || tab.query || t("tabs.untitled");
  const values = useMemo(
    () => ({
      tag: [...new Set(list.flatMap((row) => row.tags))].sort(),
      category: [...new Set(list.flatMap((row) => row.category ?? []))].sort(),
      tracker: [...new Set(list.flatMap((row) => row.tracker ?? []))].sort(),
    }),
    [list],
  );

  /** A chip-level change: undoable with ⌘Z. */
  // A tab the user made is edited in place: filter-bar edits (chips, builder, sort) rewrite its query.
  // Built-in tabs keep the lens model. The fuzzy name input always stays a lens.
  // A tab whose query does not parse stays a lens: folding would replace text we cannot read.
  const ownTab = activeTab && !BUILT_IN_TABS.includes(activeTab.id) && tabParsed.ast ? activeTab : null;
  const writeTabQuery = (id: string, query: string) =>
    run(async () => {
      await api.updateTab(id, { query });
      await tabs.reload();
      // The saved tab now says it: drop the interim copy unless something newer replaced it.
      setLensState((current) => (current.scope === query ? { ...current, scope: undefined } : current));
    });
  const setLens = (next: Lens) => {
    if (ownTab && (next.scope !== undefined || next.query.trim() !== "")) {
      const query = combinedQuery(next, ownTab.query);
      setUndo((stack) => [...stack.slice(-49), { lens, tab: { id: ownTab.id, query: ownTab.query } }]);
      // Shown as the scope until the tab list reloads with the new query.
      setLensState({ ...next, query: "", scope: query });
      void writeTabQuery(ownTab.id, query);
      return;
    }
    setUndo((stack) => [...stack.slice(-49), { lens }]);
    setLensState(next);
  };
  const undoLens = () => {
    const last = undo[undo.length - 1];
    if (!last) return;
    setUndo(undo.slice(0, -1));
    if (last.tab) {
      setLensState({ ...last.lens, scope: last.tab.query });
      void writeTabQuery(last.tab.id, last.tab.query);
    } else setLensState(last.lens);
  };

  // Switching tabs (sidebar, back/forward, reload) clears the lens; the old tab keeps a session
  // snapshot behind its "restore lens" pill. `onSwitch` lets save / undo-save override that once.
  const lensRef = useRef(lens);
  lensRef.current = lens;
  const lastTab = useRef(tabId);
  const onSwitch = useRef({ snapshot: true, next: NO_LENS });
  useEffect(() => {
    if (lastTab.current === tabId) return;
    const from = lastTab.current;
    lastTab.current = tabId;
    const { snapshot, next } = onSwitch.current;
    onSwitch.current = { snapshot: true, next: NO_LENS };
    const old = lensRef.current;
    if (snapshot && hasLens(old)) setSnapshots((all) => ({ ...all, [from]: old }));
    setLensState(next);
    setUndo([]);
    setSaveOpen(false);
    setBuilderOpen(false);
  }, [tabId]);

  // An address naming a tab that no longer exists opens All and says why.
  const loadedTabs = tabs.data?.tabs;
  useEffect(() => {
    if (!loadedTabs || loadedTabs.some((tab) => tab.id === tabId)) return;
    navigate(ALL_TAB, true);
    setNotice(t("tabs.gone"));
  }, [loadedTabs, tabId, navigate, t]);

  const loadedList = torrents.data;
  useEffect(() => {
    if (!detailView || !loadedList || loadedList.some((row) => row.id === detailView.id)) return;
    navigate(tabId, true);
    setNotice(t("detail.gone"));
  }, [detailView, loadedList, tabId, navigate, t]);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(null), UNDO_SAVE_MS);
    return () => clearTimeout(timer);
  }, [saved]);

  const refresh = () => {
    void torrents.reload();
    void tabs.reload();
    void stats.reload();
  };
  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      refresh();
    } catch (e) {
      handleError(e);
    }
  };

  const patchTab = (id: string, patch: TabPatch) => run(() => api.updateTab(id, patch));
  const deleteTab = (id: string) =>
    run(async () => {
      if (id === tabId) navigate(ALL_TAB);
      await api.deleteTab(id);
      await tabs.reload();
    });

  // "Save as tab": the only way a lens reaches the sidebar. The new tab holds tab query AND lens.
  const saveQuery = tabAst ? combine(tabAst, lens) : "";
  const duplicate = tabList.find((tab) => canonical(tab.query) === saveQuery);
  const saveDraft: SaveDraft | null =
    saveOpen && tabAst && hasLens(lens)
      ? { query: saveQuery, duplicate: duplicate ? { id: duplicate.id, label: tabLabel(duplicate) } : null }
      : null;
  const confirmSave = (name: string) =>
    run(async () => {
      const tab = await api.createTab({ name, query: saveQuery, group: activeTab?.group ?? null });
      await tabs.reload();
      setSaved({ tab, from: tabId, lens });
      // The lens became the tab: it is cleared, not kept as a snapshot.
      onSwitch.current = { snapshot: false, next: NO_LENS };
      navigate(tab.id);
    });
  const undoSave = () => {
    if (!saved) return;
    const { tab, from, lens: before } = saved;
    setSaved(null);
    return run(async () => {
      if (tabId === from) setLensState(before);
      else {
        onSwitch.current = { snapshot: false, next: before };
        navigate(from);
      }
      await api.deleteTab(tab.id);
      await tabs.reload();
    });
  };
  const restoreLens = () => {
    setLens(snapshots[tabId]);
    setSnapshots((all) => Object.fromEntries(Object.entries(all).filter(([id]) => id !== tabId)));
  };
  const toggleDensity = () => {
    localStorage.setItem(DENSITY_KEY, compact ? "comfortable" : "compact");
    setCompact(!compact);
  };

  // ---- commands: one handler per registry entry ---------------------------------------------

  // Scope commands immediately, then forget hidden IDs so clearing a filter cannot reselect them.
  const { visibleIds, selection, cursor } = useMemo(
    () => visibleSelection(visible, picked, cursorId),
    [visible, picked, cursorId],
  );
  useEffect(() => {
    if (selection.length !== picked.length) setSelection(selection);
    if (cursorId && !cursor) setCursor(null);
    if (rowMenu && rowMenu.ids.some((id) => !visibleIds.has(id))) closeRowMenu();
  }, [selection, picked, cursorId, cursor, rowMenu, visibleIds, closeRowMenu]);
  const selectedSet = useMemo(() => new Set(selection), [selection]);
  const selected = useMemo(() => visible.filter((row) => selectedSet.has(row.id)), [visible, selectedSet]);
  // Sidebar order (pinned, smart, groups, ad-hoc): what ⌘1…9 and next/previous walk.
  const sidebarOrder = useMemo(() => {
    const s = sections(tabList);
    return [...s.pinned, ...s.smart, ...s.groups.flatMap((g) => g.tabs), ...s.adhoc];
  }, [tabList]);
  const stepTab = (step: number) => {
    const at = sidebarOrder.findIndex((tab) => tab.id === tabId);
    const next = sidebarOrder[(at + step + sidebarOrder.length) % sidebarOrder.length];
    if (next) navigate(next.id);
  };
  const moveCursor = (step: number, extend: boolean) => {
    if (visible.length === 0) return;
    const at = visible.findIndex((row) => row.id === cursor);
    const next = visible[Math.min(Math.max(at < 0 ? 0 : at + step, 0), visible.length - 1)].id;
    setCursor(next);
    setSelection((current) => (extend ? [...new Set([...current, ...(cursor ? [cursor] : []), next])] : [next]));
    document.querySelector(`[data-row="${next}"]`)?.scrollIntoView({ block: "nearest" });
  };
  // Enter or a plain click opens the page.
  const openDetails = (id: string | null) => {
    if (!id) return;
    openedFromList.current = !detailView;
    openTorrent(id, detailView?.section ?? "files");
  };
  // The tag picker opens under the torrent's tags: the hero's tag line, else its list row's tags cell (or row).
  const openPicker = (torrents: Torrent[]) => {
    const one = torrents.length === 1 ? torrents[0].id : null;
    const visibleBox = (el: Element | null) => {
      const box = el?.getBoundingClientRect();
      return box && box.width > 0 ? box : null;
    };
    const anchor = one
      ? (visibleBox(document.querySelector(`[data-tags-anchor="${one}"]`)) ?? visibleBox(document.querySelector(`[data-row="${one}"] [data-tags-cell]`)) ?? visibleBox(document.querySelector(`[data-row="${one}"]`)))
      : null;
    setPicker({ torrents, anchor });
  };
  const pauseRows = (rows: Torrent[]) => run(() => Promise.all(rows.map((row) => api.pause(row.id))));
  const resumeRows = (rows: Torrent[]) => run(() => Promise.all(rows.map((row) => api.resume(row.id))));

  /** Selection commands for `targets` (the selection, or the row whose menu was used). */
  const selectionHandlers = (targets: Torrent[]): Handlers => {
    const none = targets.length === 0 ? t("cmd.needSelection") : null;
    const one = none ?? (targets.length > 1 ? t("cmd.needOne") : null);
    const single = targets[0];
    const gated = (feature: string) => one ?? ui.gate(feature) ?? null;
    const allPaused = targets.length > 0 && targets.every(isStopped);
    return {
      // Space toggles: resumes when everything selected is paused.
      "sel.pause": { run: () => (allPaused ? resumeRows(targets) : pauseRows(targets)), disabled: none },
      "sel.resume": { run: () => resumeRows(targets), disabled: none },
      "sel.remove": { run: () => setRemoving({ torrents: targets, erase: false }), disabled: none },
      "sel.erase": { run: () => setRemoving({ torrents: targets, erase: true }), disabled: none },
      "sel.tags": { run: () => openPicker(targets), disabled: none },
      "sel.verify": { run: () => run(() => Promise.all(targets.map((row) => api.verify(row.id)))), disabled: none ?? ui.gate("verify") ?? null },
      "sel.reveal": { run: () => run(() => api.reveal(single.id)), disabled: one },
      "sel.relocate": { run: () => setPrompt({ kind: "relocate", torrents: [single] }), disabled: gated("relocate") },
      "sel.rename": { run: () => setPrompt({ kind: "rename", torrents: [single] }), disabled: gated("rename") },
      "sel.torrentFile": { run: () => run(() => downloadTorrentFile(single)), disabled: gated("torrentFile") },
      "sel.magnet": {
        run: () =>
          run(async () => {
            await navigator.clipboard.writeText(await api.magnet(single.id));
            setNotice(t("notice.magnetCopied"));
          }),
        disabled: one,
      },
      "sel.reannounce": { run: () => run(() => Promise.all(targets.map((row) => api.reannounce(row.id)))), disabled: none ?? ui.gate("reannounce") ?? null },
      "sel.copyHash": {
        run: () =>
          run(async () => {
            await navigator.clipboard.writeText(targets.map((row) => row.id).join("\n"));
            setNotice(t("notice.hashCopied", { n: targets.length }));
          }),
        disabled: none,
      },
      "sel.removeCover": { run: () => run(() => api.removeCover(single.id)), disabled: one ?? (single.cover ? null : t("cmd.needCover")) },
    };
  };
  const notPaused = (rows: Torrent[]) => rows.filter((row) => !isStopped(row));
  const paused = (rows: Torrent[]) => rows.filter(isStopped);
  const pausedCount = useMemo(() => visible.filter(isStopped).length, [visible]);
  const handler = (run: Handler["run"], disabled?: string | null): Handler => ({ run, disabled });
  const handlers: Handlers = {
    "palette.open": handler(() => setPalette({ input: "" })),
    "palette.commands": handler(() => setPalette({ input: ">" })),
    "sheet.open": handler(() => setSheetOpen(true)),
    "torrent.add": handler(() => pickRef.current?.click()),
    "tab.jump": handler((n) => {
      const tab = sidebarOrder[(n ?? 1) - 1];
      if (tab) navigate(tab.id);
    }),
    "tab.next": handler(() => stepTab(1)),
    "tab.prev": handler(() => stepTab(-1)),
    // New tab is the same surface: a tab is created from a query there.
    "tab.new": handler(() => setPalette({ input: "" })),
    "tab.save": handler(() => setSaveOpen(true), hasLens(lens) ? null : t("cmd.needLens")),
    "tab.rename": handler(() => {
      setSidebarCollapsed(false);
      setRenameRequest((n) => n + 1);
    }),
    "tab.moveUp": handler(() => activeTab && patchTab(activeTab.id, { order: Math.max(activeTab.order - 1, 0) })),
    "tab.moveDown": handler(() => activeTab && patchTab(activeTab.id, { order: activeTab.order + 1 })),
    "sidebar.toggle": handler(() => setSidebarCollapsed((c) => !c)),
    "filterBar.toggle": handler(() => setFilterCollapsed(!filterCollapsed)),
    // Both need the expanded bar; the input mounts on the next render.
    "filter.focus": handler(() => {
      setFilterCollapsed(false);
      requestAnimationFrame(() => document.getElementById("tx-fuzzy")?.focus());
    }),
    "builder.open": handler(() => {
      setFilterCollapsed(false);
      setBuilderOpen(true);
    }),
    "lens.clear": handler(() => setLens(NO_LENS), hasLens(lens) ? null : t("cmd.needLens")),
    "lens.undo": handler(undoLens, undo.length > 0 ? null : t("cmd.nothingToUndo")),
    "list.down": handler(() => moveCursor(1, false)),
    "list.up": handler(() => moveCursor(-1, false)),
    "list.extendDown": handler(() => moveCursor(1, true)),
    "list.extendUp": handler(() => moveCursor(-1, true)),
    "list.selectAll": handler(() => setSelection(visible.map((row) => row.id))),
    "list.open": handler(() => {
      const id = cursor ?? selection[0] ?? null;
      if (pane && id === paneId) expandPane();
      else if (id && prefs.rowClick === "page") openDetails(id);
      else if (id) setPane("files");
    }, cursor || selection.length ? null : t("cmd.needSelection")),
    ...selectionHandlers(selected),
    "tab.pauseAll": handler(() => pauseRows(notPaused(visible))),
    "tab.resumeAll": handler(() => resumeRows(paused(visible))),
    "all.pause": handler(() => pauseRows(notPaused(list))),
    "all.resume": handler(() => resumeRows(paused(list))),
    "nav.back": handler(() => (detailView ? backToList() : settingsView ? leaveSettings() : window.history.back())),
    "nav.forward": handler(() => window.history.forward()),
    "settings.open": handler(() => openSettingsPage()),
    "terminal.toggle": handler(() => setTerminalOpen((open) => !open)),
    "density.toggle": handler(() => toggleDensity()),
    "columns.edit": handler(() => setColumnsOpen(true)),
    "auth.logout": { run: () => signOut(), unavailable: !health?.authRequired },
  };
  const dialogOpen = palette !== null || sheetOpen || !!removing || !!prompt;
  useKeymap(COMMANDS, handlers, !needsLogin && !dialogOpen, DESKTOP);
  // Menu bar items and files opened with TorrentX (desktop shell). A disabled command says why, as its row would.
  const shellHandlers = useRef(handlers);
  shellHandlers.current = handlers;
  useEffect(
    () =>
      setShellTarget({
        command: (id) => {
          const h = shellHandlers.current[id];
          if (!h || h.unavailable) return;
          if (h.disabled) setNotice(h.disabled);
          else h.run();
        },
        open: (add) => {
          if (paletteOpen.current) addQueue.current.push(add);
          else {
            paletteOpen.current = true;
            setPalette({ input: "", add });
          }
        },
      }),
    [],
  );

  const onListKey = (e: ReactKeyboardEvent) => {
    const found = commandFor(e.nativeEvent, LIST_KEYS, { mac: IS_MAC, desktop: DESKTOP });
    const h = found && handlers[found.def.id];
    if (!found || !h) return;
    e.preventDefault();
    if (!h.disabled) h.run(found.arg);
  };
  const onRowClick = (id: string, e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || selectMode) {
      // ⇧-click or ⌘-click (or any click in selection mode) adds or drops the row; ⇧↑ / ⇧↓ extend a range.
      setSelectMode(true);
      setSelection((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));
      setCursor(id);
      return;
    }
    // A plain click shows the torrent in the pane under the list (or its page, per `rowClick`); a double click opens its page.
    setSelection([id]);
    setCursor(id);
    if (prefs.rowClick === "page") openDetails(id);
    else setPane((current) => current ?? "files");
  };
  const exitSelectMode = () => {
    setSelectMode(false);
    setSelection([]);
  };
  // A Shift tap (pressed and released alone) on the list opens selection mode; Esc closes it.
  const selectKeys = useRef<{ shiftAlone: boolean; enabled: boolean; open: boolean; closePane: (() => void) | null }>({ shiftAlone: false, enabled: false, open: false, closePane: null });
  selectKeys.current.enabled = !pageView && !dialogOpen && !needsLogin;
  selectKeys.current.open = selectMode;
  selectKeys.current.closePane = pane ? () => setPane(null) : null;
  useEffect(() => {
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && (e.target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName));
    const down = (e: KeyboardEvent) => {
      const k = selectKeys.current;
      k.shiftAlone = e.key === "Shift" && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat ? true : e.key === "Shift" && k.shiftAlone;
      if (e.key === "Escape" && k.open && k.enabled && !typing(e)) {
        setSelectMode(false);
        setSelection([]);
      } else if (e.key === "Escape" && k.closePane && k.enabled && !typing(e) && !e.defaultPrevented) k.closePane();
    };
    const up = (e: KeyboardEvent) => {
      const k = selectKeys.current;
      if (e.key === "Shift" && k.shiftAlone && k.enabled && !typing(e)) setSelectMode(true);
      k.shiftAlone = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);
  const onAction = (tor: Torrent, action: TorrentAction) => selectionHandlers([tor])[COMMAND_FOR_ACTION[action]].run();

  // A file opened from the palette: its torrent's Files section, scrolled to it, highlighted for a moment.
  const [focusFile, setFocusFile] = useState<{ torrentId: string; index: number } | null>(null);
  const clearFocus = useCallback(() => setFocusFile(null), []);
  const openFile = (torrentId: string, index: number) => {
    openedFromList.current = !detailView;
    openTorrent(torrentId, "files");
    setFocusFile({ torrentId, index });
  };
  const jumpTorrent = (id: string) => {
    setSelection([id]);
    setCursor(id);
    openDetails(id);
  };
  const openSettingsPage = (section: SettingsSection = "general") => {
    if (!settingsView) settingsFrom.current = view;
    openSettings(section);
  };
  // Back to where settings was opened from (sections replace each other in history), else the tab.
  const leaveSettings = () => {
    if (settingsFrom.current) window.history.back();
    else navigate(tabId);
  };
  const settingsBack = settingsFrom.current?.kind === "torrent" ? (list.find((x) => x.id === (settingsFrom.current as { id: string }).id)?.name ?? "") : activeTab ? tabLabel(activeTab) : "";
  // Back to the list it came from: history when we pushed the page, else a fresh entry.
  const paneId = cursor ?? selection[0] ?? null;
  // The pane's torrent as a page, on the same section.
  const expandPane = () => {
    if (!paneId) return;
    openedFromList.current = true;
    openTorrent(paneId, pane ?? "files");
  };
  const backToList = () => {
    if (openedFromList.current) window.history.back();
    else navigate(tabId);
  };
  const applyFromPalette = (next: Lens, inAll: boolean) => {
    setBuilderOpen(false);
    if (inAll && tabId !== ALL_TAB) {
      onSwitch.current = { snapshot: true, next };
      navigate(ALL_TAB);
    } else setLens(next);
  };
  const createFromPalette = (query: string, name: string) =>
    run(async () => {
      // Not activated: the palette never steals the current view. An empty name = named by its query.
      const tab = await api.createTab({ name, query });
      setNotice(t("palette.created", { tab: tabLabel(tab) }));
    });

  const onDropFiles = (e: DragEvent) => {
    const file = [...e.dataTransfer.files].find((f) => f.name.endsWith(".torrent"));
    if (!file) return;
    e.preventDefault();
    setPalette({ input: "", add: { kind: "file", file } });
  };

  const onSettingsSaved = () => {
    void settings.reload();
    void caps.reload();
    void refreshHealth();
    refresh();
  };

  if (needsLogin) {
    return (
      <UiContext.Provider value={ui}>
        <Login
          expired={!loggedOut && torrents.data != null}
          version={health?.version}
          onLoggedIn={() => {
            setLoggedOut(false);
            setNeedsLogin(false);
            void refreshHealth();
          }}
        />
      </UiContext.Provider>
    );
  }

  const detailTorrent = detailView ? list.find((x) => x.id === detailView.id) : undefined;
  const paneTorrent = pane && paneId ? list.find((x) => x.id === paneId) : undefined;

  const banner = "animate-banner-in flex shrink-0 items-center gap-[10px] border-b border-ui-border bg-ui-accent-soft px-[16px] py-[8px] text-[12px] text-ui-accent";

  return (
    <UiContext.Provider value={ui}>
      <Shell
        onCloseSidebar={() => setSidebarCollapsed(true)}
        onDragOver={(e) => e.dataTransfer.types.includes("Files") && e.preventDefault()}
        onDrop={onDropFiles}
        sidebarOpen={!sidebarCollapsed}
        sidebar={
            <Sidebar
              tabs={tabList}
              activeId={tabId}
              counts={counts}
              errors={errors}
              lensCount={lensCount}
              stats={stats.data}
              onActivate={(id) => {
                navigate(id);
                if (isNarrow()) setSidebarCollapsed(true);
              }}
              onCreate={() => setPalette({ input: "" })}
              onPatch={patchTab}
              onDelete={deleteTab}
              onSaveLens={hasLens(lens) && !ownTab ? () => setSaveOpen(true) : null}
              renameRequest={renameRequest}
            />
        }
        top={
          <TopBar
            crumb={
              detailView
                ? { back: activeTab ? tabLabel(activeTab) : "", name: detailTorrent?.name ?? "", onBack: backToList }
                : settingsView
                  ? { back: settingsBack, root: t("set.title"), name: t(`set.section.${settingsView.section}`), caption: t("set.autosave"), onBack: leaveSettings }
                  : undefined
            }
            trailing={
              settingsView ? (
                <SettingsSearch
                  onPick={(hit) => {
                    openSettings(hit.section, true);
                    setFocusRow(hit.id);
                  }}
                />
              ) : undefined
            }
            title={activeTab ? tabLabel(activeTab) : ""}
            onOpenPalette={() => setPalette({ input: "" })}
            onAdd={pageView ? undefined : () => handlers["torrent.add"].run()}
            matchCount={visible.length}
            pauseCount={visible.length - pausedCount}
            resumeCount={pausedCount}
            onPauseAll={pageView ? undefined : () => handlers["tab.pauseAll"].run()}
            onResumeAll={pageView ? undefined : () => handlers["tab.resumeAll"].run()}
            lensCount={lensCount}
            sidebarCollapsed={sidebarCollapsed}
            onExpandSidebar={() => setSidebarCollapsed(false)}
            onCollapseSidebar={() => setSidebarCollapsed(true)}
            compact={compact}
            onToggleDensity={toggleDensity}
            filterBarOpen={!filterCollapsed}
            onToggleFilterBar={() => setFilterCollapsed(!filterCollapsed)}
            terminalOpen={terminalOpen}
            onToggleTerminal={() => setTerminalOpen(!terminalOpen)}
            onOpenSettings={() => openSettingsPage()}
            onLogout={
              health?.authRequired ? signOut : undefined
            }
          />
        }
        status={
          <StatusBar
            shown={visible.length}
            inTab={inTab}
            total={list.length}
            lensActive={hasLens(lens)}
            engine={health?.engine}
            engineError={engineError}
            stats={stats.data}
          />
        }
      >
        <div className={pageView ? "hidden" : "contents"}>
        <FilterBar
          lens={lens}
          tabQuery={activeTab?.query ?? ""}
          ownTab={!!ownTab}
          onLens={setLens}
          onFuzzy={(text) => setLensState((current) => ({ ...current, fuzzy: text }))}
          snapshot={!hasLens(lens) ? (snapshots[tabId] ?? null) : null}
          onRestore={restoreLens}
          tabName={activeTab ? tabLabel(activeTab) : ""}
          all={list}
          values={values}
          builderOpen={builderOpen}
          onBuilder={setBuilderOpen}
          save={saveDraft}
          onSaveOpen={() => setSaveOpen(true)}
          onSaveConfirm={(name) => void confirmSave(name)}
          onSaveCancel={() => setSaveOpen(false)}
          onGoTo={navigate}
          collapsed={filterCollapsed}
          onCollapse={setFilterCollapsed}
        />
        </div>
        {selectMode && !pageView && <SelectionBar count={selected.length} allPaused={selected.length > 0 && selected.every(isStopped)} handlers={selectionHandlers(selected)} onClear={exitSelectMode} />}
        {updates.notice && (
          <div className={banner}>
            <span className="flex-1">
              {t("update.available", { version: updates.notice.version })}{" "}
              <a href={updates.notice.url} target="_blank" rel="noreferrer" className="underline">
                {t("update.link")}
              </a>
            </span>
            <button onClick={updates.dismiss} aria-label={t("common.dismiss")} className="-my-[5px] rounded-[6px] p-[5px] hover:bg-ui-accent/10 hover:text-ui-text">
              <X size={14} />
            </button>
          </div>
        )}
        {saved && (
          <div className={banner} role="status">
            <span className="flex-1 break-all">{t("save.done", { tab: tabLabel(saved.tab) })}</span>
            <button onClick={() => void undoSave()} className="underline hover:text-ui-text">
              {t("save.undo")}
            </button>
          </div>
        )}
        {removed.length > 0 && (
          <div className={banner} role="status">
            <span className="flex-1 break-all">
              {t("remove.done", { name: removed.length === 1 ? removed[0].name : t("remove.many", { n: removed.length }) })}
            </span>
            <button
              onClick={() => {
                const restore = removed;
                setRemoved([]);
                void Promise.all(restore.map((x) => api.addUri(x.uri, { savePath: x.savePath })))
                  .then(refresh)
                  .catch(handleError);
              }}
              className="underline hover:text-ui-text"
            >
              {t("save.undo")}
            </button>
            <button onClick={() => setRemoved([])} aria-label={t("common.dismiss")} className="-my-[5px] rounded-[6px] p-[5px] hover:bg-ui-accent/10 hover:text-ui-text">
              <X size={14} />
            </button>
          </div>
        )}
        {notice && (
          <div className={banner}>
            <span className="flex-1 break-all">{notice}</span>
            <button onClick={() => setNotice(null)} className="hover:text-ui-text">
              {t("common.dismiss")}
            </button>
          </div>
        )}
        <main className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Hidden, not unmounted, while a torrent page is open: back finds the same scroll offset. */}
          <div className={pageView ? "hidden" : "flex min-h-0 flex-1 flex-col"}>
          <TorrentList
            torrents={visible}
            all={list}
            loading={torrents.data === null && !torrents.error}
            onAdd={() => pickRef.current?.click()}
            onPaste={() => setPalette({ input: "" })}
            tabAst={tabAst}
            tabError={scopeParsed ? scopeParsed.error : tabParsed.error}
            tabQuery={activeTab?.query ?? ""}
            tabName={activeTab ? tabLabel(activeTab) : ""}
            onOpenBuilder={() => {
              setFilterCollapsed(false);
              setBuilderOpen(true);
            }}
            onSearchAll={() => {
              // Same lens, whole library: the All tab.
              onSwitch.current = { snapshot: true, next: { ...lens, scope: undefined } };
              navigate(ALL_TAB);
            }}
            fuzzy={fuzzy}
            lensAst={lensAst}
            lens={lens}
            onLens={setLens}
            sort={sort}
            onSort={(field) => setLens({ ...lens, query: clickSort(lens.query, tabAst ? sortKeys(tabAst) : [], field) })}
            compact={compact}
            columns={columns}
            onColumns={setColumns}
            widths={widths}
            onWidths={setWidths}
            columnsOpen={columnsOpen}
            onColumnsOpen={setColumnsOpen}
            selection={selectedSet}
            cursor={cursor}
            onRowClick={onRowClick}
            onRowOpen={(id) => openDetails(id)}
            onListKey={onListKey}
            onAction={onAction}
            onRowMenu={(id, x, y) => {
              // A right click inside the selection acts on all of it; elsewhere it selects that row.
              const ids = selection.includes(id) ? selection : [id];
              if (!selection.includes(id)) {
                setSelection([id]);
                setCursor(id);
              }
              setRowMenu({ x, y, ids });
            }}
            engineError={engineError}
            onRetry={torrents.reload}
            onOpenSettings={() => openSettingsPage("engine")}
          />
          {rowMenu && (() => {
            const targets = visible.filter((row) => rowMenu.ids.includes(row.id));
            return targets.length === 0 ? null : (
              <RowMenu
                x={rowMenu.x}
                y={rowMenu.y}
                handlers={selectionHandlers(targets)}
                stopped={targets.every(isStopped)}
                hasCover={targets.some((row) => row.cover)}
                single={targets.length === 1}
                onPane={(section) => {
                  setCursor(targets[0].id);
                  setPane(section);
                }}
                onPage={() => {
                  setCursor(targets[0].id);
                  openedFromList.current = true;
                  openTorrent(targets[0].id, pane ?? "files");
                }}
                onClose={closeRowMenu}
              />
            );
          })()}
          {paneTorrent && pane && (
            <DetailPane>
              <Suspense fallback={null}>
                <DetailPage
                  id={paneTorrent.id}
                  section={pane}
                  onSection={setPane}
                  onAction={onAction}
                  onError={handleError}
                  onPollError={onPollError}
                  onNotice={setNotice}
                  toolbar={
                    <span className="flex items-center gap-[2px] pb-[6px]">
                      <button className="rounded-[6px] p-[5px] text-ui-text-3 hover:bg-ui-surface-2 hover:text-ui-text" title={t("pane.expand")} aria-label={t("pane.expand")} onClick={expandPane}>
                        <Maximize2 size={13} />
                      </button>
                      <button className="rounded-[6px] p-[5px] text-ui-text-3 hover:bg-ui-surface-2 hover:text-ui-text" title={t("pane.close")} aria-label={t("pane.close")} onClick={() => setPane(null)}>
                        <X size={14} />
                      </button>
                    </span>
                  }
                />
              </Suspense>
            </DetailPane>
          )}
          </div>
          {detailView && (
            <Suspense fallback={null}>
            <DetailPage
              id={detailView.id}
              section={detailView.section}
              onSection={(section) => openTorrent(detailView.id, section, true)}
              onAction={onAction}
              onError={handleError}
              onPollError={onPollError}
              onNotice={setNotice}
              focusFile={focusFile?.torrentId === detailView.id ? focusFile.index : null}
              onFocused={clearFocus}
            />
            </Suspense>
          )}
          {settingsView && (
            <Suspense fallback={null}>
            <SettingsPage
              section={settingsView.section}
              onSection={(section) => openSettings(section, true)}
              focusRow={focusRow}
              onFocused={clearFocusRow}
              setLeaveGuard={setLeaveGuard}
              onSaved={onSettingsSaved}
              onError={handleError}
              onNotice={setNotice}
              engineError={engineError}
              dhtNodes={stats.data?.dhtNodes ?? null}
              grammarVersion={tabs.data?.grammarVersion ?? null}
              tabCount={tabList.length}
              version={health?.version}
              checkUpdates={updates.checkNow}
            />
            </Suspense>
          )}
          {terminalOpen && (
            <Terminal onClose={() => setTerminalOpen(false)} onChanged={refresh} />
          )}
        </main>
        {palette !== null && (
          <Palette
            initial={palette.input}
            values={values}
            initialAdd={palette.add}
            settings={settings.data}
            diskFree={stats.data?.diskFree ?? null}
            onAdded={(_id, name, warning) => {
              refresh();
              setNotice([t("addflow.added", { name }), warning].filter(Boolean).join(" "));
            }}
            tabs={tabList}
            counts={counts}
            activeTab={activeTab}
            tabLabel={tabLabel}
            all={list}
            handlers={handlers}
            desktop={DESKTOP}
            onApply={applyFromPalette}
            onJumpTab={navigate}
            onJumpTorrent={jumpTorrent}
            onOpenSettings={(section) => openSettingsPage(section)}
            here={detailView ? { id: detailView.id, name: list.find((row) => row.id === detailView.id)?.name ?? detailView.id } : null}
            onOpenFile={openFile}
            onError={handleError}
            onCreateTab={(query, name) => void createFromPalette(query, name)}
            onPauseMatches={(rows) => void pauseRows(notPaused(rows))}
            onTagMatches={(rows) => openPicker(rows)}
            onSheet={() => {
              closePalette();
              setSheetOpen(true);
            }}
            closing={paletteClosing}
            onClose={closePalette}
          />
        )}
        <input
          ref={pickRef}
          type="file"
          accept=".torrent,application/x-bittorrent"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) setPalette({ input: "", add: { kind: "file", file } });
          }}
        />
        {sheetOpen && <ShortcutSheet desktop={DESKTOP} onClose={() => setSheetOpen(false)} />}
        {removing && (
          <RemoveDialog
            torrents={removing.torrents}
            deleteData={removing.erase}
            onClose={() => setRemoving(null)}
            onRemoved={(restorable, completed) => {
              setRemoved(restorable);
              const gone = new Set(completed.map((row) => row.id));
              setSelection((current) => current.filter((id) => !gone.has(id)));
              if (detailView && gone.has(detailView.id)) navigate(tabId, true);
              setRemoving(null);
              refresh();
            }}
          />
        )}
        {prompt && (
          <PromptDialog
            title={
              prompt.kind === "relocate" ? (
                <>
                  <FolderInput size={16} className="mr-2" /> {t("action.relocate")}
                </>
              ) : (
                <>
                  <Edit3 size={16} className="mr-2" /> {t("action.rename")}
                </>
              )
            }
            label={t(prompt.kind === "relocate" ? "prompt.newPath" : "prompt.newName")}
            initial={prompt.kind === "relocate" ? prompt.torrents[0].savePath : prompt.torrents[0].name}
            onClose={() => setPrompt(null)}
            onSubmit={async (value) => {
              if (prompt.kind === "relocate") await api.relocate(prompt.torrents[0].id, value);
              else await api.rename(prompt.torrents[0].id, value);
              refresh();
            }}
          />
        )}
        {picker && (
          <TagPicker
            torrents={picker.torrents}
            tags={values.tag}
            categories={values.category}
            anchor={picker.anchor}
            onClose={() => setPicker(null)}
            onChanged={refresh}
            onError={handleError}
          />
        )}
      </Shell>
    </UiContext.Provider>
  );
}
