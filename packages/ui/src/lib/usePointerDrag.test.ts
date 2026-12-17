import assert from "node:assert/strict";
import { test } from "node:test";
import { captureDrag } from "./usePointerDrag.ts";

for (const end of ["pointerup", "pointercancel", "lostpointercapture", "blur", "buttons released", "unmount"]) {
  test(`pointer drag ignores another pointer and releases after ${end}`, () => {
    const view = new EventTarget();
    let captured: number | null = null;
    const target = Object.assign(new EventTarget(), {
      ownerDocument: { defaultView: view },
      setPointerCapture: (id: number) => { captured = id; },
      hasPointerCapture: (id: number) => captured === id,
      releasePointerCapture: () => { captured = null; },
    });
    const send = (type: string, pointerId: number, buttons = 1) =>
      target.dispatchEvent(Object.assign(new Event(type), { pointerId, buttons }));
    let moves = 0;
    const commits: boolean[] = [];
    const start = (id: number) => captureDrag(target as unknown as HTMLElement, id, {
      move: () => moves++,
      end: (commit) => commits.push(commit),
    });
    const cancel = start(1);
    send("pointermove", 2);
    send("pointerup", 2);
    send("pointermove", 1);
    assert.equal(captured, 1);
    if (end === "blur") view.dispatchEvent(new Event("blur"));
    else if (end === "buttons released") send("pointermove", 1, 0);
    else if (end === "unmount") cancel();
    else send(end, 1);
    assert.equal(captured, null);
    send("pointermove", 1);
    send("pointerup", 1);
    start(3);
    send("pointermove", 3);
    send("pointerup", 3);
    assert.equal(moves, 2);
    assert.deepEqual(commits, [end === "pointerup", true]);
  });
}
