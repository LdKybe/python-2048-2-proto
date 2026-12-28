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

/** 表示されている盤。同じマスに 2 枚あれば失敗する。 */
function shownBoard() {
  const board = Array(16).fill(0);
  for (const [cell = -1, value] of shownTiles()) {
    expect(board[cell]).toBe(0);
    board[cell] = value;
  }
  return board;
}

/** 表示されているタイルの、行き先のマスと数字。同じマスに 2 枚あってもよい。 */
function shownTiles() {
  return [...document.querySelectorAll(".tile")]
    .map((tile) => {
      const { style } = /** @type {HTMLElement} */ (tile);
      const row = Number(style.getPropertyValue("--row"));
      return [row * 4 + Number(style.getPropertyValue("--column")), Number(tile.textContent)];
    })
    .sort(([a = 0, x = 0], [b = 0, y = 0]) => a - b || x - y);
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

/** 上から 3 行目、左から 2 列目に 4 がある盤 */
const MIDDLE = rows([0, 0, 0, 0], [0, 0, 0, 0], [0, 4, 0, 0]);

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
    start(MIDDLE);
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

describe("W-16 タイルを滑らかに動かす", () => {
  test("120 ミリ秒の間は、合体する前のタイルが行き先へ動き、そのあとで合体と新しいタイルを表示する", () => {
    start(rows([2, 0, 2, 4]));
    press("ArrowLeft");
    const moving = [
      [0, 2],
      [0, 2],
      [1, 4],
    ];
    expect(shownTiles()).toEqual(moving);
    clock.advance(119);
    expect(shownTiles()).toEqual(moving);
    clock.advance(1);
    expect(shownBoard()).toEqual(rows([4, 4, 2, 0]));
    // 現れ方のアニメーションは、合体したタイルと新しいタイルだけに付く
    const arrivals = [...document.querySelectorAll(".tile")].map(
      (tile) => /** @type {HTMLElement} */ (tile).dataset.arrival,
    );
    expect(arrivals).toEqual(["merged", undefined, "spawned"]);
  });

  test("スコアは、移動が終わる前に変わる", () => {
    start(rows([2, 2, 0, 0]));
    press("ArrowLeft");
    expect(shownNumber("スコア")).toBe(4);
  });

  test("移動の途中で次の操作をすると、前の合体と新しいタイルを表示してから動かす", () => {
    start(rows([2, 2, 0, 0]));
    press("ArrowLeft"); // [4, 2, 0, 0] になる
    clock.advance(60);
    press("ArrowRight"); // [0, 0, 4, 2] に動き、左上に 2 が出る
    expect(shownTiles()).toEqual([
      [2, 4],
      [3, 2],
    ]);
    // 前の移動のタイマーは残っていない
    clock.advance(119);
    expect(shownTiles()).toHaveLength(2);
    clock.advance(1);
    expect(shownBoard()).toEqual(rows([2, 0, 4, 2]));
  });

  test("動かない操作は、途中の移動を止めない", () => {
    start(rows([0, 2, 0, 0]));
    press("ArrowLeft"); // [2, 2, 0, 0] になる
    press("ArrowUp");
    expect(shownTiles()).toEqual([[0, 2]]);
    clock.advance(120);
    expect(shownBoard()).toEqual(rows([2, 2, 0, 0]));
  });

  test("素早く続けて操作しても、最後の盤が状態と同じになる", () => {
    /** @type {string[]} */
    const answers = [];
    const spy = (/** @type {string} */ request) => {
      answers.push(handle(request));
      return /** @type {string} */ (answers.at(-1));
    };
    start(rows([2, 2, 4, 8], [2, 0, 4, 0], [0, 16, 0, 2]), { handle: spy });
    for (const code of ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"]) {
      press(code);
      clock.advance(30);
    }
    clock.advance(120);
    expect(answers).toHaveLength(5);
    expect(shownBoard()).toEqual(JSON.parse(answers.at(-1) ?? "").state.board);
  });
});

describe("W-5 ドラッグとスワイプで動かす", () => {
  /** `MIDDLE` の 4 が動いた先のマス */
  const PLACES = { left: 8, right: 11, up: 1, down: 13 };

  /** @param {string} type @param {number} x @param {number} y @param {PointerEventInit & { on?: Element }} [options] */
  function point(type, x, y, { on = document.body, ...options } = {}) {
    const buttons = type === "pointerup" ? 0 : 1;
    const init = { pointerId: 1, pointerType: "mouse", buttons, clientX: x, clientY: y, ...options };
    on.dispatchEvent(new PointerEvent(type, { bubbles: true, ...init }));
  }

  /** 動いた回数。最初の盤は `MIDDLE` とする。 */
  function countMoves() {
    let count = 0;
    start(MIDDLE, {
      handle: (request) => {
        count += 1;
        return handle(request);
      },
    });
    return () => count;
  }

  describe.each(["mouse", "touch"])("%s", (pointerType) => {
    test.each(
      /** @type {const} */ ([
        ["left", -24, 5],
        ["right", 24, -5],
        ["up", 5, -24],
        ["down", -5, 24],
        ["right", 30, 30],
        ["left", -30, 30],
      ]),
    )("%s (%i, %i)", (direction, x, y) => {
      start(MIDDLE);
      point("pointerdown", 100, 200, { pointerType });
      point("pointermove", 100 + x, 200 + y, { pointerType });
      clock.advance(120);
      expect(shownBoard()[PLACES[direction]]).toBe(4);
    });
  });

  test("24 px 動いた時点で 1 回だけ動かし、離すまで次は動かさない", () => {
    const moves = countMoves();
    point("pointerdown", 100, 100);
    point("pointermove", 123, 100);
    expect(moves()).toBe(0);
    point("pointermove", 124, 100);
    expect(moves()).toBe(1);
    point("pointermove", 200, 100);
    point("pointermove", 100, 200);
    expect(moves()).toBe(1);
    point("pointerup", 100, 200);
    point("pointermove", 200, 200);
    expect(moves()).toBe(1);
    point("pointerdown", 100, 100);
    point("pointermove", 100, 130);
    expect(moves()).toBe(2);
  });

  test("動かさずに離したら、そのあとの動きは数えない", () => {
    const moves = countMoves();
    point("pointerdown", 100, 100);
    point("pointerup", 100, 100);
    point("pointermove", 200, 100);
    expect(moves()).toBe(0);
  });

  test("ブラウザーが操作を取り消したら、そのあとの動きは数えない", () => {
    const moves = countMoves();
    point("pointerdown", 100, 100);
    point("pointercancel", 100, 100);
    point("pointermove", 200, 100);
    expect(moves()).toBe(0);
  });

  test("画面の外でボタンを離していたら、戻ってきたときに動かさない", () => {
    const moves = countMoves();
    point("pointerdown", 100, 100);
    point("pointermove", 200, 100, { buttons: 0 });
    point("pointermove", 300, 100);
    expect(moves()).toBe(0);
  });

  test("2 本目の指は無視し、1 本目の指はそのまま使える", () => {
    const moves = countMoves();
    const second = { pointerId: 2, pointerType: "touch" };
    const first = { pointerType: "touch" };
    point("pointerdown", 100, 100, first);
    point("pointerdown", 300, 100, second);
    point("pointermove", 200, 100, second);
    point("pointerup", 200, 100, second);
    expect(moves()).toBe(0);
    point("pointermove", 100, 140, first);
    expect(moves()).toBe(1);
  });

  test.each([1, 2])("マウスの左以外のボタン (%i) は無視する", (button) => {
    const moves = countMoves();
    point("pointerdown", 100, 100, { button });
    point("pointermove", 200, 100);
    expect(moves()).toBe(0);
  });

  test("画面のボタンの上から始まった操作は無視する", () => {
    const moves = countMoves();
    const button = document.createElement("button");
    button.append(document.createElement("span"));
    document.body.append(button);
    point("pointerdown", 100, 100, { on: /** @type {Element} */ (button.firstElementChild) });
    point("pointermove", 200, 100);
    expect(moves()).toBe(0);
  });
});
