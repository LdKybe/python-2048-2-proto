// 盤とタイルの表示と、移動のアニメーション。

/** @typedef {import("./types.js").Result} Result */

const MOVE_MS = 120;

/** タイルの位置を決める。`style.css` が、この 2 つの値から表示する場所を計算する。 @param {HTMLElement} tile @param {number} cell */
function place(tile, cell) {
  tile.style.setProperty("--row", String(Math.floor(cell / 4)));
  tile.style.setProperty("--column", String(cell % 4));
}

/** @param {number} cell @param {number} value */
function createTile(cell, value) {
  const tile = document.createElement("div");
  tile.className = "tile";
  tile.dataset.value = String(value);
  tile.textContent = String(value);
  place(tile, cell);
  return tile;
}

/**
 * @param {HTMLElement} layer タイルを置く要素
 * @param {import("./types.js").Clock} clock
 */
export function createBoardView(layer, clock) {
  /** マスの番号と、そこにあるタイル。 @type {Map<number, HTMLElement>} */
  let tiles = new Map();
  /** 移動の終わりにする処理。移動の途中だけある。 @type {{ timer: number, run: () => void } | null} */
  let ending = null;

  const tileAt = (/** @type {number} */ cell) => /** @type {HTMLElement} */ (tiles.get(cell));

  /** 操作が終わったあとの盤を表示する。 @param {Result} result */
  function render({ state, merges, spawned }) {
    tiles = new Map();
    state.board.forEach((value, cell) => {
      if (value !== 0) tiles.set(cell, createTile(cell, value));
    });
    for (const { cell } of merges) tileAt(cell).dataset.arrival = "merged";
    for (const { cell } of spawned) tileAt(cell).dataset.arrival = "spawned";
    layer.replaceChildren(...tiles.values());
  }

  /** 移動の途中なら、終わりの処理をすぐに行う。 */
  function finish() {
    if (!ending) return;
    const { timer, run } = ending;
    ending = null;
    clock.clearTimeout(timer);
    run();
  }

  return {
    finish,
    render,
    /** タイルを行き先まで動かし、終わったら結果の盤を表示して `onEnd` を呼ぶ。 @param {Result} result @param {() => void} onEnd */
    move(result, onEnd) {
      // 表示したばかりのタイルも動いて見えるように、今の位置をブラウザーに計算させる
      void layer.offsetWidth;
      for (const { from, to } of result.motions) place(tileAt(from), to);
      const run = () => {
        render(result);
        onEnd();
      };
      ending = { timer: clock.setTimeout(finish, MOVE_MS), run };
    },
  };
}
