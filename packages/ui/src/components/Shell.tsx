import type { DragEvent, ReactNode } from "react";
import { useUi } from "../lib/context";
import { WindowControls } from "./WindowControls";

interface ShellProps {
  /** Kept mounted while collapsed, so it can slide out. */
  sidebar: ReactNode;
  sidebarOpen: boolean;
  top: ReactNode;
  status: ReactNode;
  children: ReactNode;
  /** Narrow screens: the open sidebar is a drawer over the page; tapping outside it closes it. */
  onCloseSidebar: () => void;
  onDragOver: (e: DragEvent) => void;
  onDrop: (e: DragEvent) => void;
}

/** Browser-style frame: sidebar on the left; top bar, content and status bar stacked beside it. */
export function Shell({ sidebar, sidebarOpen, top, status, children, onCloseSidebar, onDragOver, onDrop }: ShellProps) {
  const { t } = useUi();
  return (
    <div className="relative flex h-full w-full bg-ui-bg font-ui text-ui-text" onDragOver={onDragOver} onDrop={onDrop}>
      <WindowControls />
      {/* Wide screens: the column's width animates and clips the fixed-width sidebar, so it slides out to the left. */}
      <div
        inert={!sidebarOpen}
        className={`flex shrink-0 overflow-hidden md:transition-[width] md:duration-200 md:ease-out md:motion-reduce:transition-none ${sidebarOpen ? "md:w-[248px] max-md:fixed max-md:inset-y-0 max-md:left-0 max-md:z-40 max-md:max-w-[85vw] max-md:shadow-xl max-md:animate-drawer-in" : "md:w-0 max-md:hidden"}`}
      >
        {sidebar}
      </div>
      {sidebarOpen && <button type="button" tabIndex={-1} aria-label={t("sidebar.collapse")} onClick={onCloseSidebar} className="fixed inset-0 z-30 animate-fade-in bg-ui-bg/70 md:hidden" />}
      {/* Named for the page transition (index.css); the sidebar outside it stays still. */}
      <div className="flex min-w-0 flex-1 flex-col [view-transition-name:tx-main]">
        {top}
        {children}
        {status}
      </div>
    </div>
  );
}
