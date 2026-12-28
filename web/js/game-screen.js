// 遊ぶ画面。今の状態を持ち、部品をつなぐ。
import { effectFor } from "./effects.js";

/**
 * @param {HTMLElement} root
 * @param {import("./types.js").GameProps} props
 */
export function mountGame(root, props) {
  const { board, score } = props.first.state;
  const lines = [`盤 ${board.join(" ")}`, `スコア ${score}`, `粒 ${effectFor(4).particles}`];
  root.replaceChildren(
    ...lines.map((line) => {
      const row = document.createElement("p");
      row.textContent = line;
      return row;
    }),
  );
}
