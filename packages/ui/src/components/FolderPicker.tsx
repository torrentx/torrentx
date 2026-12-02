import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, Folder, FolderSearch } from "lucide-react";
import { api, type DirListing } from "@torrentx/api-client";
import { useUi } from "../lib/context";
import { isTauri, pickFolderNative } from "../lib/window";
import { Modal } from "./Modal";

interface BrowseButtonProps {
  /** The folder the picker starts in; empty = the server's home folder. */
  value: string;
  onPick: (path: string) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * "Browse…" for a save path. The desktop window opens the native folder dialog (its server is this machine);
 * a browser lists the server's folders, since the path is on the machine running TorrentX, not the viewer's.
 */
export function BrowseButton({ value, onPick, disabled, className = "" }: BrowseButtonProps) {
  const { t } = useUi();
  const [open, setOpen] = useState(false);
  const browse = () => {
    if (!isTauri()) return setOpen(true);
    // A failed native dialog (permission missing in an old build) falls back to the server listing.
    pickFolderNative(value).then((path: string | null) => path && onPick(path), () => setOpen(true));
  };
  return (
    <>
      <button type="button" disabled={disabled} title={t("folder.browse")} aria-label={t("folder.browse")} onClick={browse} className={`flex shrink-0 items-center gap-[6px] disabled:opacity-40 ${className}`}>
        <FolderSearch size={13} /> {t("folder.browse")}
      </button>
      {open &&
        createPortal(
          <div data-folder-picker>
            <FolderBrowser
              start={value}
              onClose={() => setOpen(false)}
              onPick={(path) => {
                setOpen(false);
                onPick(path);
              }}
            />
          </div>,
          document.body,
        )}
    </>
  );
}

const row = "flex w-full items-center gap-[8px] rounded-[6px] px-[8px] py-[5px] text-left font-code text-[11px] text-ui-text-2 hover:bg-ui-surface-2 hover:text-ui-text";

function FolderBrowser({ start, onPick, onClose }: { start: string; onPick: (path: string) => void; onClose: () => void }) {
  const { t } = useUi();
  const [listing, setListing] = useState<DirListing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const go = (path: string, fallback?: string): Promise<void> =>
    api.listDirs(path).then(
      (l) => {
        setListing(l);
        setError(null);
      },
      // A typed path that does not exist yet opens the home folder instead of a dead end.
      (e: unknown) => (fallback !== undefined ? go(fallback) : setError(e instanceof Error ? e.message : String(e))),
    );
  useEffect(() => {
    void go(start.trim(), start.trim() ? "" : undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const join = (l: DirListing, name: string) => (l.path.endsWith(l.sep) ? l.path + name : l.path + l.sep + name);

  return (
    <Modal
      title={t("folder.title")}
      onClose={onClose}
      footer={
        <>
          <button className="rounded-[8px] px-[12px] py-[6px] text-[12px] text-ui-text-2 hover:bg-ui-surface-2" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button data-autofocus className="rounded-[8px] bg-ui-accent px-[12px] py-[6px] text-[12px] font-semibold text-ui-bg hover:opacity-90 disabled:opacity-40" disabled={!listing} onClick={() => listing && onPick(listing.path)}>
            {t("folder.choose")}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-[8px]">
        <div className="flex items-center gap-[6px]">
          <button className="rounded-[6px] border border-ui-border p-[5px] text-ui-text-2 hover:text-ui-text disabled:opacity-40" disabled={!listing?.parent} title={t("folder.up")} aria-label={t("folder.up")} onClick={() => listing?.parent && void go(listing.parent)}>
            <ArrowUp size={13} />
          </button>
          <span className="min-w-0 flex-1 truncate font-code text-[11px] text-ui-text" title={listing?.path}>
            {listing?.path ?? "…"}
          </span>
          {listing && listing.roots.length > 1 && (
            <select aria-label={t("folder.drive")} className="rounded-[6px] border border-ui-border bg-ui-surface-2 px-[6px] py-[3px] font-code text-[11px] text-ui-text-2" value={listing.roots.find((r) => listing.path.toUpperCase().startsWith(r.toUpperCase())) ?? ""} onChange={(e) => void go(e.target.value)}>
              {listing.roots.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          )}
        </div>
        {error && <p className="font-code text-[11px] text-ui-red">{error}</p>}
        <div className="flex h-[300px] flex-col overflow-y-auto rounded-[8px] border border-ui-border p-[4px]">
          {listing?.dirs.map((name) => (
            <button key={name} className={row} onClick={() => void go(join(listing, name))}>
              <Folder size={13} className="shrink-0 text-ui-amber" />
              <span className="truncate">{name}</span>
            </button>
          ))}
          {listing && listing.dirs.length === 0 && <span className="px-[8px] py-[6px] font-code text-[11px] text-ui-text-3">{t("folder.empty")}</span>}
        </div>
      </div>
    </Modal>
  );
}
