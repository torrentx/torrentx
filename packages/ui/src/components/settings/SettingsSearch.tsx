// Lives apart from SettingsPage so the top bar can show it while the page itself loads lazily.
import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { useUi } from "../../lib/context";
import { searchRows, type RowHit } from "../../lib/settings";
import { KeyCaps } from "../KeyCaps";

/** "Search settings ⌘F": rows across every section; choosing one opens its section at that row. */
export function SettingsSearch({ onPick }: { onPick: (hit: RowHit) => void }) {
  const { t } = useUi();
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const hits = useMemo(
    () =>
      searchRows(query, (row) => ({
        title: t(`set.${row.id}`, { types: "HTTP / SOCKS4" }),
        desc: t(`set.${row.id}.desc`, { engine: "", age: "" }),
        section: t(`set.section.${row.section}`),
      })).slice(0, 8),
    [query, t],
  );
  useEffect(() => {
    // Page-local, like the palette's keys: only while the settings page is open.
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const pick = (hit: RowHit | undefined) => {
    if (!hit) return;
    onPick(hit);
    setQuery("");
    input.current?.blur();
  };
  return (
    <div className="relative w-[140px] shrink-0 sm:w-[210px] lg:w-[230px]">
      <label className="flex items-center gap-[7px] rounded-full border border-transparent bg-ui-surface-2 px-[12px] py-[8px] focus-within:border-ui-accent">
        <Search size={13} className="shrink-0 text-ui-text-3" />
        <input
          ref={input}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setCursor(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setCursor((c) => Math.min(c + 1, hits.length - 1));
            else if (e.key === "ArrowUp") setCursor((c) => Math.max(c - 1, 0));
            else if (e.key === "Enter") pick(hits[cursor]);
            else if (e.key === "Escape") {
              setQuery("");
              e.currentTarget.blur();
            } else return;
            e.preventDefault();
          }}
          placeholder={t("set.search")}
          aria-label={t("set.search")}
          className="min-w-0 flex-1 bg-transparent text-[12px] text-ui-text placeholder:text-ui-text-3 focus:outline-none"
        />
        {!query && <KeyCaps binding="Mod+F" tone="hidden text-ui-text-3 sm:inline" />}
      </label>
      {query.trim() && (
        <ul role="listbox" className="absolute right-0 top-[calc(100%+6px)] z-40 w-[min(340px,calc(100vw-24px))] overflow-hidden rounded-[10px] border border-ui-border-strong bg-ui-surface py-[4px] shadow-lg">
          {hits.length === 0 && <li className="px-[12px] py-[8px] text-[12px] text-ui-text-3">{t("set.search.none")}</li>}
          {hits.map((hit, i) => (
            <li key={hit.id} role="option" aria-selected={i === cursor}>
              <button
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(hit)}
                onMouseEnter={() => setCursor(i)}
                className={`flex w-full items-center gap-[10px] px-[12px] py-[7px] text-left ${i === cursor ? "bg-ui-surface-2" : ""}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] text-ui-text">{hit.title}</span>
                  <span className="block truncate text-[10.5px] text-ui-text-3">{hit.desc}</span>
                </span>
                <span className="shrink-0 font-code text-[10px] text-ui-text-3">{t(`set.section.${hit.section}`)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
