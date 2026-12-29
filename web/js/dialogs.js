// 確認の画面、終了の案内、達成の演出。

const CELEBRATION_MS = 2000;

/** @typedef {(name: string) => HTMLElement} FindPart 画面の部品を `data-part` の名前で探す */

/**
 * 最初からやり直してよいかを確かめる画面。Esc キーで閉じる動作は、ブラウザーの `<dialog>` に任せる。
 * @param {FindPart} part
 * @param {() => void} onRestart
 */
export function createConfirmation(part, onRestart) {
  const dialog = /** @type {HTMLDialogElement} */ (part("confirm"));
  part("confirm-continue").addEventListener("click", () => dialog.close());
  part("confirm-restart").addEventListener("click", () => {
    dialog.close();
    onRestart();
  });
  return {
    open: () => dialog.showModal(),
    isOpen: () => dialog.open,
  };
}

/**
 * 終了の案内。
 * @param {FindPart} part
 * @param {() => void} onRestart
 */
export function createEnding(part, onRestart) {
  part("ending-restart").addEventListener("click", onRestart);
  return {
    /** 終わっていれば案内を出し、そうでなければ消す。 @param {import("./types.js").Result} result */
    update({ over, state }) {
      part("ending-score").textContent = String(state.score);
      part("ending").hidden = !over;
    },
  };
}

/**
 * 2048 の達成を祝う表示。操作は妨げない。
 * @param {FindPart} part
 * @param {import("./types.js").Clock} clock
 */
export function createCelebration(part, clock) {
  let timer = 0;

  function hide() {
    clock.clearTimeout(timer);
    part("celebration").textContent = "";
  }

  return {
    hide,
    /** 表示する。表示の途中なら、最初からやり直す。 */
    show() {
      hide();
      // 消えた状態を 1 度計算させる。させないと、アニメーションが最初からにならない
      void part("celebration").offsetWidth;
      part("celebration").textContent = "2048 達成！";
      timer = clock.setTimeout(hide, CELEBRATION_MS);
    },
  };
}
