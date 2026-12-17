import { useState } from "react";
import { Trash2 } from "lucide-react";
import { api, type Torrent } from "@torrentx/api-client";
import { useUi } from "../lib/context";
import { bytes } from "../lib/format";
import { Modal, buttonClass, dangerButtonClass, primaryButtonClass } from "./Modal";

/** What "Undo" needs to add a torrent back where it was (only when its data was kept). */
export interface Restorable {
  name: string;
  uri: string;
  savePath: string;
}

interface RemoveDialogProps {
  torrents: Torrent[];
  deleteData?: boolean;
  onClose: () => void;
  /** `restorable` lists the removed torrents that can be added back; empty when their data was deleted. */
  onRemoved: (restorable: Restorable[], removed: Torrent[]) => void;
}

const joinPath = (dir: string, name: string) => `${dir.replace(/[\\/]+$/, "")}/${name}`;

export function RemoveDialog({ torrents: original, deleteData: initial = false, onClose, onRemoved }: RemoveDialogProps) {
  const { t } = useUi();
  const [deleteData, setDeleteData] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A retry starts at the first failed item. Preserve Undo even if the user cancels the rest.
  const [progress, setProgress] = useState<{ count: number; undo: Restorable[] }>({ count: 0, undo: [] });
  const torrents = original.slice(progress.count);
  const close = () => {
    if (busy) return;
    if (progress.count) onRemoved(progress.undo, original.slice(0, progress.count));
    else onClose();
  };

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    // Magnets must be read before removal; a torrent without one simply can't be undone.
    const uris = deleteData ? [] : await Promise.all(torrents.map((x) => api.magnet(x.id).catch(() => null)));
    const restorable = [...progress.undo];
    for (const [i, torrent] of torrents.entries()) {
      try {
        await api.remove(torrent.id, deleteData);
      } catch (e) {
        setError(t("remove.failed", { name: torrent.name, error: e instanceof Error ? e.message : String(e) }));
        setProgress({ count: progress.count + i, undo: restorable });
        setBusy(false);
        return;
      }
      const uri = uris[i];
      if (uri) restorable.push({ name: torrent.name, uri, savePath: torrent.savePath });
    }
    onRemoved(restorable, original);
  };

  const wanted = torrents.reduce((sum, x) => sum + x.wantedSize, 0);

  return (
    <Modal
      title={
        <>
          <Trash2 size={16} className="mr-2" /> {torrents.length === 1 ? t("remove.title") : t("remove.multiple", { n: torrents.length })}
        </>
      }
      onClose={close}
      confirm
      // Return removes only when the files are kept; with "delete files" on, no button is the default.
      onReturn={deleteData ? undefined : () => void remove()}
      footer={
        <>
          <button className={buttonClass} onClick={close} disabled={busy} data-autofocus={initial || undefined}>
            {t("common.cancel")}
          </button>
          <button className={deleteData ? dangerButtonClass : primaryButtonClass} onClick={remove} disabled={busy} data-autofocus={!initial || undefined}>
            {deleteData ? t("remove.confirmErase") : t("remove.confirm")}
          </button>
        </>
      }
    >
      <ul data-selectable className="mb-4 max-h-40 overflow-y-auto text-ui-text">
        {torrents.map((torrent) => (
          <li key={torrent.id} className="break-all" dir="auto">
            {torrent.name}
          </li>
        ))}
      </ul>
      <label className={`flex cursor-pointer items-center gap-2 ${deleteData ? "text-ui-red" : "text-ui-text-2"}`}>
        <input type="checkbox" disabled={busy} className="accent-ui-red" checked={deleteData} onChange={(e) => setDeleteData(e.target.checked)} />
        {t("remove.alsoData")}
      </label>
      {deleteData && (
        <div className="mt-2 rounded-md border border-ui-red/40 bg-ui-red-soft px-3 py-2 text-ui-red">
          <p>{t("remove.warning", { size: bytes(wanted) })}</p>
          <ul className="mt-1 max-h-24 overflow-y-auto font-code text-[11px]">
            {torrents.map((torrent) => (
              <li key={torrent.id} className="break-all">
                {joinPath(torrent.savePath, torrent.name)}
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && (
        <p role="alert" className="mt-3 break-words text-xs text-ui-red">
          {error}
        </p>
      )}
    </Modal>
  );
}
