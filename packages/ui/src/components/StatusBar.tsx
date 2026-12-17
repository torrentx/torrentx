import type { EngineKind, Stats } from "@torrentx/api-client";
import { useUi } from "../lib/context";
import { bytes } from "../lib/format";

interface StatusBarProps {
  /** Rows in the list: the same evaluation the list renders. */
  shown: number;
  total: number;
  /** Torrents matching the tab query alone. */
  inTab: number;
  lensActive: boolean;
  engine?: EngineKind;
  engineError: string | null;
  stats: Stats | null;
}

export function StatusBar({ shown, total, inTab, lensActive, engine, engineError, stats }: StatusBarProps) {
  const { t } = useUi();
  const counts =
    lensActive && shown === 0 && inTab > 0
      ? t("status.matchNone", { m: total, k: inTab })
      : t(lensActive ? "status.matchLens" : "status.match", { n: shown, m: total });
  return (
    <footer className="flex h-[36px] shrink-0 items-center gap-[8px] border-t border-ui-border bg-ui-chrome-2 px-[12px] sm:gap-[12px] sm:px-[16px] text-[11px] tabular-nums text-ui-text-3">
      {engineError ? (
        <span className="truncate">{t("list.loadFailed")}</span>
      ) : (
        <>
          <span className="sr-only sm:not-sr-only sm:truncate" title={counts}>{counts}</span>
          <span className="whitespace-nowrap sm:hidden" aria-hidden="true" title={counts}>{shown} / {total}</span>
        </>
      )}
      <span className="flex-1" />
      {engine && (
        <span className="flex items-center gap-[6px] whitespace-nowrap" title={engineError ?? undefined}>
          <span className={`h-[6px] w-[6px] rounded-full ${engineError ? "bg-ui-red" : "bg-ui-green"}`} />
          {engine} · {engineError ? t("status.engineDown") : t("status.engineOk")}
        </span>
      )}
      <span className={engineError ? "hidden whitespace-nowrap sm:inline" : "whitespace-nowrap"}>{t("status.free", { size: stats?.diskFree == null ? "—" : bytes(stats.diskFree) })}</span>
    </footer>
  );
}
