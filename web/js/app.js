// 読み込みから、ゲームを始めるまでの流れ。
import { newGame } from "./engine.js";
import { mountGame } from "./game-screen.js";
import { connectRules } from "./runtime.js";

/**
 * @param {HTMLElement} root `data-phase` を持つ要素
 * @param {import("./types.js").AppDeps} deps
 */
export async function startApp(root, { fetchParts, storage, clock, random }) {
  const handle = connectRules(await fetchParts());
  const settings = { best: 0, sound: true };
  const first = newGame(handle, random, settings.best);
  const game = /** @type {HTMLElement} */ (root.querySelector("#game"));
  mountGame(game, { handle, first, settings, storage, clock, random });
  root.dataset.phase = "playing";
}
