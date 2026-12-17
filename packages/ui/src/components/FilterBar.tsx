import { useRef, useState, type FormEvent } from "react";
import { ChevronsDownUp, ChevronsUpDown, Code, Funnel, RotateCcw, Save, Search } from "lucide-react";
import type { Torrent } from "@torrentx/api-client";
import { chips, complete, parse, STATES, type Field } from "@torrentx/query";
import { useUi } from "../lib/context";
import { addChips, combinedQuery, moveChip, negateChip, predicateCount, removeChip, scopeOf, splitScope, type Lens } from "../lib/lens";
import { Chip } from "./Chip";
import { FilterBuilder } from "./FilterBuilder";

export interface SaveDraft {
  /** Tab query AND lens, canonical. */
  query: string;
  /** An existing tab that already holds this query. */
  duplicate: { id: string; label: string } | null;
}

interface FilterBarProps {
  lens: Lens;
  /** The active tab's saved query: its chips lead the row and can be edited for this visit only. */
  tabQuery: string;
  /** A tab the user made: edits rewrite it, so there is no "Save as tab". */
  ownTab: boolean;
  /** A chip-level change (undoable). */
  onLens: (lens: Lens) => void;
  /** Typing in the fuzzy input. */
  onFuzzy: (text: string) => void;
  /** The lens this tab had before the user switched away. */
  snapshot: Lens | null;
  onRestore: () => void;
  tabName: string;
  all: Torrent[];
  values: Partial<Record<Field, string[]>>;
  builderOpen: boolean;
  onBuilder: (open: boolean) => void;
  save: SaveDraft | null;
  onSaveOpen: () => void;
  onSaveConfirm: (name: string) => void;
  onSaveCancel: () => void;
  onGoTo: (tabId: string) => void;
  /** Collapsed: only the chips stay (nothing when there are none); the top bar toggle brings it back. */
  collapsed: boolean;
  onCollapse: (collapsed: boolean) => void;
}

const field = "rounded-[8px] border border-transparent bg-ui-surface-2 text-[12px] text-ui-text placeholder-ui-text-3 focus:border-ui-accent focus:outline-none";
const ghost = "flex items-center gap-[6px] rounded-[8px] px-[10px] py-[7px] text-[12px] font-medium text-ui-accent hover:bg-ui-accent-soft disabled:text-ui-text-3 disabled:opacity-50 disabled:hover:bg-transparent";
const accent = "flex items-center gap-[6px] rounded-[8px] bg-ui-accent px-[12px] py-[6px] text-[12px] font-semibold text-ui-bg hover:opacity-90";

function SaveAsTab({ save, onConfirm, onCancel, onGoTo }: { save: SaveDraft; onConfirm: (name: string) => void; onCancel: () => void; onGoTo: (id: string) => void }) {
  const { t } = useUi();
  const [name, setName] = useState(save.query);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (save.duplicate) onGoTo(save.duplicate.id);
    // A name left equal to the query stays "named by its query" (ad-hoc).
    else onConfirm(name.trim() === save.query ? "" : name.trim());
  };
  return (
    <form onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && onCancel()} className="flex flex-wrap items-center gap-[8px] border-b border-ui-border bg-ui-accent-soft px-[14px] py-[8px]">
      <Save size={13} className="text-ui-accent" />
      {save.duplicate ? (
        <span className="flex-1 text-[12px] text-ui-text">{t("save.duplicate", { tab: save.duplicate.label })}</span>
      ) : (
        <>
          <input className={`${field} w-[230px] px-[9px] py-[6px] font-ui text-[12px]`} value={name} onChange={(e) => setName(e.target.value)} aria-label={t("save.name")} autoFocus />
          <code className="min-w-0 flex-1 truncate font-code text-[11px] text-ui-accent" title={save.query}>
            {save.query}
          </code>
        </>
      )}
      <button type="button" className={ghost} onClick={onCancel}>
        {t("common.cancel")}
      </button>
      <button type="submit" className={accent} autoFocus={!!save.duplicate}>
        {save.duplicate ? t("save.goTo") : t("save.confirm")}
      </button>
    </form>
  );
}

/** The lens editor: fuzzy name input, funnel + builder, the always-visible chip row, save as tab. */
export function FilterBar(props: FilterBarProps) {
  const { lens, tabQuery, ownTab, onLens, onFuzzy, snapshot, onRestore, tabName, all, values, builderOpen, onBuilder, save, onSaveOpen, onSaveConfirm, onSaveCancel, onGoTo, collapsed, onCollapse } = props;
  const { t } = useUi();
  const draftInput = useRef<HTMLInputElement>(null);
  const builderButton = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);

  const scope = scopeOf(lens, tabQuery);
  const tabList = chips(parse(scope).ast ?? { type: "and", items: [] });
  const list = chips(parse(lens.query).ast ?? { type: "and", items: [] });
  const count = predicateCount(scope) + predicateCount(lens.query);
  const setScope = (next: string) => onLens({ ...lens, scope: next });
  const [draggingTab, setDraggingTab] = useState<number | null>(null);
  const draftError = draft ? parse(draft).error : null;
  const setQuery = (query: string) => onLens({ ...lens, query });
  const errorText = draftError && `${draftError.message}${draftError.suggestion ? ` — ${t("filter.didYouMean", { suggestion: draftError.suggestion })}` : ""}`;

  const invalidState = draftError && draft && /(?:^|[\s(])!?(?:state:!?|:state\s+)$/i.test(draft.slice(0, draftError.column));
  const completion = draft === null ? null : complete(draft, draft.length, values);
  const submitDraft = (e: FormEvent) => {
    e.preventDefault();
    if (!draft?.trim() || draftError) return;
    setQuery(addChips(lens.query, draft));
    setDraft("");
  };
  const funnelStyle = builderOpen || count > 0
    ? "bg-ui-accent-soft text-ui-accent"
    : "text-ui-text-2 hover:bg-ui-surface-2 hover:text-ui-text";

  const builderQuery = builderOpen ? combinedQuery(lens, tabQuery) : "";
  const saveForm = save && <SaveAsTab key={save.query} save={save} onConfirm={onSaveConfirm} onCancel={onSaveCancel} onGoTo={onGoTo} />;
  if (collapsed && list.length === 0 && tabList.length === 0 && !snapshot) return saveForm || null;

  return (
    <>
      <div className="relative z-20 shrink-0 bg-ui-bg">
        <div className={`flex flex-wrap items-center gap-[5px] px-[14px] sm:px-[16px] ${collapsed ? "min-h-[38px] py-[5px]" : "pb-[10px] pt-[3px]"}`}>
          {!collapsed && (
            <>
              <label className={`${field} flex min-w-[132px] flex-1 basis-[40%] items-center gap-[7px] px-[9px] py-[7px] focus-within:border-ui-accent sm:w-[210px] sm:flex-none`}>
                <Search size={13} className="shrink-0 text-ui-text-3" />
                <input id="tx-fuzzy" className="min-w-0 flex-1 bg-transparent caret-ui-accent placeholder-ui-text-3 focus:outline-none" value={lens.fuzzy} onChange={(e) => onFuzzy(e.target.value)} placeholder={t("filter.fuzzy")} aria-label={t("filter.fuzzy")} />
              </label>
              <button
                type="button"
                ref={builderButton}
                data-command="builder.open"
                aria-label={`${t("filter.build")} · ${t("filter.funnel", { n: count })}`}
                onClick={() => onBuilder(!builderOpen)}
                aria-expanded={builderOpen}
                title={t("builder.title")}
                className={`flex items-center gap-[6px] rounded-[8px] px-[10px] py-[7px] text-[12px] font-medium ${funnelStyle}`}
              >
                <Funnel size={13} />
                {t("filter.build")}
                {count > 0 && <span className="font-code text-[11px]">{count}</span>}
              </button>
              <span className="hidden h-[18px] w-px bg-ui-border sm:inline" />
            </>
          )}
          {tabList.map((chip, i) => (
            <Chip
              key={`tab:${i}:${chip.text}`}
              chip={chip}
              status={draggingTab === i ? "dragging" : "default"}
              onRemove={() => setScope(removeChip(scope, i))}
              onNegate={() => setScope(negateChip(scope, i))}
              onDragStart={() => setDraggingTab(i)}
              onDragEnd={() => setDraggingTab(null)}
              onDrop={() => {
                if (draggingTab !== null && draggingTab !== i) setScope(moveChip(scope, draggingTab, i));
                setDraggingTab(null);
              }}
            />
          ))}
          {tabList.length > 0 && list.length > 0 && <span className="h-[14px] w-px bg-ui-border-strong" />}
          {list.map((chip, i) => (
            <Chip
              key={`${i}:${chip.text}`}
              chip={chip}
              status={dragging === i ? "dragging" : "active"}
              onRemove={() => setQuery(removeChip(lens.query, i))}
              onNegate={() => setQuery(negateChip(lens.query, i))}
              onDragStart={() => setDragging(i)}
              onDragEnd={() => setDragging(null)}
              onDrop={() => {
                if (dragging !== null && dragging !== i) setQuery(moveChip(lens.query, dragging, i));
                setDragging(null);
              }}
            />
          ))}
          {snapshot && (
            <button type="button" onClick={onRestore} className="flex items-center gap-[5px] rounded-full border border-ui-accent-line px-[9px] py-[4px] font-code text-[10px] text-ui-accent hover:bg-ui-accent-soft">
              <RotateCcw size={11} /> {t("filter.restore")}
            </button>
          )}
          {!collapsed &&
            (draft === null ? (
              <button type="button" onClick={() => { onBuilder(false); setDraft(""); }} className="flex items-center gap-[5px] rounded-[8px] px-[9px] py-[7px] text-[12px] font-medium text-ui-text-2 hover:bg-ui-surface-2 hover:text-ui-text">
                <Code size={14} /> {t("filter.type")}
              </button>
            ) : (
              <form className="w-[320px] max-w-full" onSubmit={submitDraft}>
                <input
                  className={`${field} w-full px-[8px] py-[7px] font-code ${draftError ? "!border-ui-red text-ui-red" : ""}`}
                  value={draft}
                  ref={draftInput}
                  list="tx-filter-complete"
                  autoFocus
                  placeholder="field:value"
                  aria-label={t("filter.type")}
                  aria-invalid={!!draftError}
                  aria-describedby={draftError ? "tx-filter-error" : undefined}
                  title={errorText ?? undefined}
                  onChange={(e) => setDraft(e.target.value)}
                  onBlur={() => !draft && setDraft(null)}
                  onKeyDown={(e) => e.key === "Escape" && setDraft(null)}
                />
                <datalist id="tx-filter-complete">
                  {completion?.options.map((option) => (
                    <option key={option} value={draft.slice(0, completion.from) + option} />
                  ))}
                </datalist>
              </form>
            ))}
          <span className="hidden flex-1 sm:block" />
          {!collapsed && !ownTab && (
            <button type="button" data-command="tab.save" onClick={onSaveOpen} disabled={list.length === 0 && !lens.fuzzy.trim() && lens.scope === undefined} className={`${ghost} max-sm:disabled:hidden`}>
              <Save size={13} /> {t("filter.saveAsTab")}
            </button>
          )}
          <button type="button" data-command="filterBar.toggle" onClick={() => onCollapse(!collapsed)} title={collapsed ? t("filter.expand") : t("filter.collapse")} className={`rounded-[7px] p-[6px] text-ui-text-3 hover:bg-ui-surface-2 hover:text-ui-text ${collapsed ? "ml-auto" : "max-sm:hidden"}`}>
            {collapsed ? <ChevronsUpDown size={14} /> : <ChevronsDownUp size={14} />}
          </button>
        </div>
        {draftError && !collapsed && (
          <div className="flex flex-wrap items-center gap-[6px] px-[14px] pb-[10px]">
            <p id="tx-filter-error" role="status" className="min-w-0 break-words text-[12px] text-ui-red">{errorText}</p>
            {invalidState && draft && STATES.map((state) => (
              <button
                type="button"
                key={state}
                className="rounded-[6px] border border-ui-border-strong px-[7px] py-[4px] font-code text-[11px] text-ui-text-2 hover:border-ui-accent hover:text-ui-accent"
                onClick={() => {
                  setDraft(draft.slice(0, draftError.column) + state + draft.slice(draftError.column + draftError.length));
                  draftInput.current?.focus();
                }}
              >
                {state}
              </button>
            ))}
          </div>
        )}
        {builderOpen && !collapsed && (
          <FilterBuilder
            key={builderQuery}
            query={builderQuery}
            tabName={tabName}
            all={all}
            values={values}
            onClose={() => {
              onBuilder(false);
              builderButton.current?.focus();
            }}
            onApply={(query) => {
              onLens({ ...lens, ...(ownTab ? { query: "", scope: query } : splitScope(tabQuery, query)) });
              onBuilder(false);
              builderButton.current?.focus();
            }}
            onSaveAsTab={
              ownTab
                ? null
                : (query) => {
                    onLens({ ...lens, ...splitScope(tabQuery, query) });
                    onBuilder(false);
                    onSaveOpen();
                  }
            }
          />
        )}
      </div>
      {saveForm}
    </>
  );
}
