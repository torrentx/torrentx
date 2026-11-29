import type { DragEvent, ReactNode } from "react";
import { useUi } from "../lib/context";
import { WindowControls } from "./WindowControls";

interface ShellProps {
  /** Null while collapsed. */
  sidebar: ReactNode;
  top: ReactNode;
  status: ReactNode;
  children: ReactNode;
  /** Narrow screens: the open sidebar is a drawer over the page; tapping outside it closes it. */
  onCloseSidebar: () => void;
  onDragOver: (e: DragEvent) => void;
  onDrop: (e: DragEvent) => void;
}

/** Browser-style frame: sidebar on the left; top bar, content and status bar stacked beside it. */
export function Shell({ sidebar, top, status, children, onCloseSidebar, onDragOver, onDrop }: ShellProps) {
  const { t } = useUi();
  return (
    <div className="relative flex h-full w-full bg-ui-bg font-ui text-ui-text" onDragOver={onDragOver} onDrop={onDrop}>
      <WindowControls />
      {sidebar && (
        <>
          <div className="contents max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:flex max-md:max-w-[85vw] max-md:shadow-xl max-md:animate-drawer-in">{sidebar}</div>
          <button type="button" tabIndex={-1} aria-label={t("sidebar.collapse")} onClick={onCloseSidebar} className="fixed inset-0 z-30 animate-fade-in bg-ui-bg/70 md:hidden" />
        </>
      )}
      <div className="flex min-w-0 flex-1 flex-col">
        {top}
        {children}
        {status}
      </div>
    </div>
  );
}
