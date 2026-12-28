// 遊ぶ画面 (mountGame) のテスト。本物の MicroPython とルールを使う。
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { mountGame } from "../../web/js/game-screen.js";
import { installBrowser } from "./browser.js";
import { createClock, createRandom, createStorage, loadRules, openPage } from "./helpers.js";

/** @typedef {import("../../web/js/types.js").GameProps} GameProps */

/** @type {import("../../web/js/types.js").RuleHandler} */
let handle;
/** @type {ReturnType<typeof createClock>} */
let clock;

beforeAll(async () => {
  handle = await loadRules();
});

beforeEach(() => {
  installBrowser();
  clock = createClock();
});

/** 上から順に行を並べた盤。足りない行は空ける。 @param {number[][]} lines */
function rows(...lines) {
  return [...lines.flat(), ...Array(16).fill(0)].slice(0, 16);
}

/**
 * 決まった盤から遊ぶ画面を始める。
 * @param {number[]} board
 * @param {Partial<import("../../web/js/types.js").State> & Partial<GameProps>} [options]
 */
function start(board, { score = 0, best = 0, ...props } = {}) {
  const page = openPage();
  const root = /** @type {HTMLElement} */ (page.querySelector("#game"));
  const first = {
    state: { board, score, best },
    over: false,
    changed: true,
    made2048: false,
    motions: [],
    merges: [],
    spawned: [],
  };
  mountGame(root, {
    handle,
    first,
    settings: { best, sound: true },
    storage: createStorage(),
    clock,
    random: createRandom(),
    ...props,
  });
}

/** 表示されているタイル。同じマスに 2 枚あれば失敗する。 */
function shownBoard() {
  const board = Array(16).fill(0);
  for (const tile of document.querySelectorAll(".tile")) {
    const { style } = /** @type {HTMLElement} */ (tile);
    const cell = Number(style.getPropertyValue("--row")) * 4 + Number(style.getPropertyValue("--column"));
    expect(board[cell]).toBe(0);
    board[cell] = Number(tile.textContent);
  }
  return board;
}

/** ラベルの付いた数字。 @param {string} label */
function shownNumber(label) {
  const group = document.querySelector(`[role="group"][aria-label="${label}"]`);
  return Number(group?.textContent?.replace(label, ""));
}

/** @param {string} code @param {KeyboardEventInit} [options] */
function press(code, options = {}) {
  const event = new KeyboardEvent("keydown", { code, bubbles: true, cancelable: true, ...options });
  document.body.dispatchEvent(event);
  return event;
}

/** キーを押し、移動が終わるまで時間を進める。 @param {string} code */
function pressAndWait(code) {
  press(code);
  clock.advance(120);
}

const MIDDLE = rows([], [0, 0, 0, 0], [0, 4, 0, 0]);

describe("W-4 キーで動かす", () => {
  test.each([
    ["ArrowLeft", 8],
    ["ArrowRight", 11],
    ["ArrowUp", 1],
    ["ArrowDown", 13],
    ["KeyA", 8],
    ["KeyD", 11],
    ["KeyW", 1],
    ["KeyS", 13],
  ])("%s", (code, cell) => {
    // 真ん中の 4 を、行の番号 2、列の番号 1 に置く
    start(rows([0, 0, 0, 0], [0, 0, 0, 0], [0, 4, 0, 0]));
    pressAndWait(code);
    expect(shownBoard()[cell]).toBe(4);
  });

  test.each(["ctrlKey", "altKey", "metaKey"])("%s と同時なら動かない", (modifier) => {
    start(MIDDLE);
    const event = press("ArrowLeft", { [modifier]: true });
    clock.advance(120);
    expect(shownBoard()).toEqual(MIDDLE);
    expect(event.defaultPrevented).toBe(false);
  });

  test("ほかのキーでは動かず、ブラウザーの動作も止めない", () => {
    start(MIDDLE);
    const event = press("KeyQ");
    clock.advance(120);
    expect(shownBoard()).toEqual(MIDDLE);
    expect(event.defaultPrevented).toBe(false);
  });

  test("矢印キーでは、ページのスクロールを止める", () => {
    start(MIDDLE);
    expect(press("ArrowDown").defaultPrevented).toBe(true);
  });
});

describe("W-6 操作の結果を表示する", () => {
  test("タイルの位置と数字、スコア、ベストスコアが結果と合う", () => {
    const random = createRandom([{ cell: 1, value: 0 }]);
    start(rows([2, 2, 4, 0], [0, 0, 0, 8]), { score: 10, best: 12, random });
    expect(shownBoard()).toEqual(rows([2, 2, 4, 0], [0, 0, 0, 8]));
    expect([shownNumber("スコア"), shownNumber("ベストスコア")]).toEqual([10, 12]);

    pressAndWait("ArrowLeft");
    // 空いているマスのうち 2 番目に 4 が出る
    expect(shownBoard()).toEqual(rows([4, 4, 0, 4], [8, 0, 0, 0]));
    expect([shownNumber("スコア"), shownNumber("ベストスコア")]).toEqual([14, 14]);
  });

  test("続けて動かすと、前の結果から計算する", () => {
    start(rows([2, 2, 0, 0]));
    pressAndWait("ArrowLeft"); // 4 が左上に、2 がその右に出る
    pressAndWait("ArrowRight"); // 4 と 2 が右に詰まり、左上に 2 が出る
    expect(shownBoard()).toEqual(rows([2, 0, 4, 2]));
  });

  test("動かない操作では、何も変わらない", () => {
    start(rows([2, 4, 0, 0]), { score: 10, best: 12 });
    pressAndWait("ArrowLeft");
    expect(shownBoard()).toEqual(rows([2, 4, 0, 0]));
    expect([shownNumber("スコア"), shownNumber("ベストスコア")]).toEqual([10, 12]);
  });

  test("ルールがエラーを返したら、盤を変えず、記録だけを残す", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const failure = new Error("rule");
    const broken = () => {
      throw failure;
    };
    start(rows([2, 0, 0, 0]), { handle: broken });
    pressAndWait("ArrowRight");
    expect(shownBoard()).toEqual(rows([2, 0, 0, 0]));
    expect(log).toHaveBeenCalledWith(expect.any(String), failure);
    log.mockRestore();
  });

  test("乱数の最大の値でも、範囲の中で計算する", () => {
    start(rows([0, 0, 0, 2]), { random: () => 1 - 2 ** -53 });
    pressAndWait("ArrowLeft");
    expect(shownBoard()).toEqual([2, ...Array(14).fill(0), 2]);
  });
});
