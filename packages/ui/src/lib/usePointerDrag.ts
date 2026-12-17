import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from "react";

interface Drag {
  move: (event: PointerEvent) => void;
  end: (committed: boolean) => void;
}

/** One pointer owns a drag until release, cancellation, capture loss or window blur. */
export function captureDrag(handle: HTMLElement, id: number, drag: Drag) {
  const events = new AbortController();
  const options = { signal: events.signal };
  const finish = (event?: Event) => {
    if (event && "pointerId" in event && event.pointerId !== id) return;
    if (events.signal.aborted) return;
    events.abort();
    if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id);
    drag.end(event?.type === "pointerup");
  };
  handle.setPointerCapture(id);
  handle.addEventListener("pointermove", (event) => {
    if (event.pointerId !== id) return;
    if (!event.buttons) finish();
    else drag.move(event);
  }, options);
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    handle.addEventListener(type, finish, options);
  }
  handle.ownerDocument.defaultView?.addEventListener("blur", finish, options);
  return () => finish();
}

export function usePointerDrag() {
  const cancel = useRef<(() => void) | null>(null);
  useEffect(() => () => cancel.current?.(), []);
  return (event: ReactPointerEvent<HTMLElement>, begin: () => Drag) => {
    if (cancel.current || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    event.stopPropagation();
    const drag = begin();
    cancel.current = captureDrag(event.currentTarget, event.pointerId, {
      move: drag.move,
      end: (committed) => {
        cancel.current = null;
        drag.end(committed);
      },
    });
  };
}
