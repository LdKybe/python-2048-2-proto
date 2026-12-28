// 遊ぶ画面。今の状態を持ち、部品をつなぐ。
import { createBoardView } from "./board-view.js";
import { move } from "./engine.js";
import { listenForMoves } from "./input.js";

/** @typedef {import("./types.js").Result} Result */

/**
 * @param {HTMLElement} root `index.html` の `#game`。画面の部品を `data-part` で持つ
 * @param {import("./types.js").GameProps} props
 */
export function mountGame(root, { handle, first, clock, random }) {
  const part = (/** @type {string} */ name) =>
    /** @type {HTMLElement} */ (root.querySelector(`[data-part="${name}"]`));
  const view = createBoardView(part("tiles"), clock);
  let { state } = first;

  function showScores() {
    part("score").textContent = String(state.score);
    part("best").textContent = String(state.best);
  }

  /** @param {import("./types.js").Direction} direction */
  function play(direction) {
    /** @type {Result} */
    let result;
    try {
      result = move(handle, random, state, direction);
    } catch (error) {
      console.error("ルールの計算に失敗しました", error);
      return;
    }
    if (!result.changed) return;
    view.finish();
    state = result.state;
    showScores();
    view.move(result, () => {});
  }

  listenForMoves(root.ownerDocument.documentElement, play);
  showScores();
  view.render(first);
}
