// 盤とタイルの表示。

/** @param {number} cell @param {number} value */
function createTile(cell, value) {
  const tile = document.createElement("div");
  tile.className = "tile";
  tile.textContent = String(value);
  tile.style.setProperty("--row", String(Math.floor(cell / 4)));
  tile.style.setProperty("--column", String(cell % 4));
  return tile;
}

/** @param {HTMLElement} layer タイルを置く要素 */
export function createBoardView(layer) {
  return {
    /** 盤を表示する。 @param {number[]} board */
    show(board) {
      const tiles = board.flatMap((value, cell) => (value === 0 ? [] : [createTile(cell, value)]));
      layer.replaceChildren(...tiles);
    },
  };
}
