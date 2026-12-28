// 確認の画面と、終了の案内。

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
