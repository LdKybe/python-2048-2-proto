// 遊ぶ画面。今の状態を持ち、部品をつなぐ。
import { createBoardView } from "./board-view.js";
import { createCelebration, createConfirmation, createEnding } from "./dialogs.js";
import { createEffects } from "./effects.js";
import { move, newGame } from "./engine.js";
import { listenForMoves } from "./input.js";
import { createSound } from "./sound.js";
import { saveBest, saveSound } from "./storage.js";

/** @typedef {import("./types.js").Result} Result */

/** ルールを呼ぶ。プログラムの間違いで失敗したら、記録だけを残して null を返す。 @param {() => Result} run */
function calculate(run) {
  try {
    return run();
  } catch (error) {
    console.error("ルールの計算に失敗しました", error);
    return null;
  }
}

/**
 * @param {HTMLElement} root `index.html` の `#game`。画面の部品を `data-part` で持つ
 * @param {import("./types.js").GameProps} props
 */
export function mountGame(root, { handle, first, settings, storage, clock, random }) {
  const part = (/** @type {string} */ name) =>
    /** @type {HTMLElement} */ (root.querySelector(`[data-part="${name}"]`));
  const area = root.ownerDocument.documentElement;
  const view = createBoardView(part("tiles"), clock);
  const effects = createEffects(part("effects"), root, clock);
  const sound = createSound(area);
  const confirmation = createConfirmation(part, restart);
  const ending = createEnding(part, restart);
  const celebration = createCelebration(part, clock);
  let { state, over } = first;
  let soundOn = settings.sound;

  function showSound() {
    part("sound").setAttribute("aria-pressed", String(soundOn));
    part("sound-state").textContent = soundOn ? "オン" : "オフ";
  }

  /** 結果を今の状態にし、スコアを表示する。 @param {Result} result */
  function accept(result) {
    ({ state, over } = result);
    part("score").textContent = String(state.score);
    part("best").textContent = String(state.best);
  }

  /** 新しいゲームの盤を表示する。 @param {Result} result */
  function begin(result) {
    accept(result);
    celebration.hide();
    view.render(result);
    ending.update(result);
  }

  function restart() {
    const result = calculate(() => newGame(handle, random, state.best));
    if (!result) return;
    view.finish();
    begin(result);
  }

  /** 移動が終わったあとの表示。 @param {Result} result */
  function settle(result) {
    effects.play(result.merges);
    if (result.made2048) celebration.show();
    ending.update(result);
  }

  /** @param {import("./types.js").Direction} direction */
  function play(direction) {
    if (over || confirmation.isOpen()) return;
    const result = calculate(() => move(handle, random, state, direction));
    if (!result?.changed) return;
    view.finish();
    if (result.state.best > state.best) saveBest(storage, result.state.best);
    accept(result);
    if (soundOn && result.merges.length > 0) {
      sound.play(Math.max(...result.merges.map(({ value }) => value)));
    }
    view.move(result, () => settle(result));
  }

  part("sound").addEventListener("click", () => {
    soundOn = !soundOn;
    showSound();
    saveSound(storage, soundOn);
  });
  part("restart").addEventListener("click", () => {
    if (over) restart();
    else confirmation.open();
  });
  listenForMoves(area, play);
  showSound();
  begin(first);
}
