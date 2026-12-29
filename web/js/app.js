// 読み込みから、ゲームを始めるまでの流れ。
import { newGame } from "./engine.js";
import { mountGame } from "./game-screen.js";
import { connectRules } from "./runtime.js";
import { readSettings } from "./storage.js";

/**
 * 読み込みが終わったらゲームを始め、`data-phase` を `playing` にする。失敗したら `failed` にする。
 * 失敗しても reject しない。
 * @param {HTMLElement} root `data-phase` を持つ要素
 * @param {import("./types.js").AppDeps} deps
 */
export async function startApp(root, { fetchParts, ...rest }) {
  try {
    const parts = await fetchParts();
    // 待つあいだに、index.html のスクリプトが失敗の案内を出していることがある
    if (root.dataset.phase !== "loading") return;
    begin(root, connectRules(parts), rest);
    root.dataset.phase = "playing";
  } catch (error) {
    console.error("ゲームを始められませんでした。", error);
    root.dataset.phase = "failed";
  }
}

/**
 * @param {HTMLElement} root
 * @param {import("./types.js").RuleHandler} handle
 * @param {Omit<import("./types.js").AppDeps, "fetchParts">} deps
 */
function begin(root, handle, { storage, clock, random }) {
  const settings = readSettings(storage);
  const first = newGame(handle, random, settings.best);
  const game = /** @type {HTMLElement} */ (root.querySelector("#game"));
  mountGame(game, { handle, first, settings, storage, clock, random });
}
