// キーの操作を、タイルを動かす向きに変える。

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

/**
 * @param {HTMLElement} area 操作を受け取る場所
 * @param {(direction: Direction) => void} onMove
 */
export function listenForMoves(area, onMove) {
  area.addEventListener("keydown", (event) => {
    const direction = KEYS[event.code];
    if (!direction || event.ctrlKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    onMove(direction);
  });
}
