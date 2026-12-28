// キー、ドラッグ、スワイプを、タイルを動かす向きに変える。

/** @typedef {import("./types.js").Direction} Direction */

/** 日本語入力がオンでも動くように、文字ではなくキーの位置で決める。 @type {Record<string, Direction>} */
const KEYS = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
  KeyA: "left",
  KeyD: "right",
  KeyW: "up",
  KeyS: "down",
};

/** この長さ (px) を動いた時点で、向きを決める。 */
const DRAG_PX = 24;

/** @param {number} x @param {number} y @returns {Direction} */
function directionOf(x, y) {
  if (Math.abs(x) >= Math.abs(y)) return x < 0 ? "left" : "right";
  return y < 0 ? "up" : "down";
}

/**
 * @param {HTMLElement} area 操作を受け取る場所
 * @param {(direction: Direction) => void} onMove
 */
export function listenForMoves(area, onMove) {
  listenForKeys(area, onMove);
  listenForDrags(area, onMove);
}

/**
 * @param {HTMLElement} area
 * @param {(direction: Direction) => void} onMove
 */
function listenForKeys(area, onMove) {
  area.addEventListener("keydown", (event) => {
    const direction = KEYS[event.code];
    if (!direction || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    onMove(direction);
  });
}

/**
 * @param {HTMLElement} area
 * @param {(direction: Direction) => void} onMove
 */
function listenForDrags(area, onMove) {
  /** 押している指かボタン。1 回動かしたら、離すまで `moved` のままにする。 @type {{ id: number, x: number, y: number, moved: boolean } | null} */
  let held = null;

  area.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || /** @type {Element} */ (event.target).closest("button, dialog")) return;
    // 画面の外で離したときは、離したことが届かない。同じマウスで押し直したら、数え直す
    if (held && held.id !== event.pointerId) return;
    held = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  });

  area.addEventListener("pointermove", (event) => {
    if (held?.id !== event.pointerId) return;
    if (event.buttons === 0) {
      held = null;
      return;
    }
    const x = event.clientX - held.x;
    const y = event.clientY - held.y;
    if (held.moved || Math.hypot(x, y) < DRAG_PX) return;
    held.moved = true;
    onMove(directionOf(x, y));
  });

  /** @param {PointerEvent} event */
  function release(event) {
    if (held?.id === event.pointerId) held = null;
  }
  area.addEventListener("pointerup", release);
  area.addEventListener("pointercancel", release);
}
