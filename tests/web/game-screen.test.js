// 遊ぶ画面 (mountGame) のテスト。本物の MicroPython とルールを使う。
import { beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { mountGame } from "../../web/js/game-screen.js";
import { installBrowser, pressEscape } from "./browser.js";
import {
  createBrokenStorage,
  createClock,
  createRandom,
  createStorage,
  loadRules,
  openPage,
} from "./helpers.js";

/** @typedef {import("../../web/js/types.js").GameProps} GameProps */

/** @type {import("../../web/js/types.js").RuleHandler} */
let handle;
/** @type {ReturnType<typeof createClock>} */
let clock;
/** @type {ReturnType<typeof installBrowser>} */
let browser;

beforeAll(async () => {
  handle = await loadRules();
});

beforeEach(() => {
  browser = installBrowser();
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

/** 見えているボタン。なければ失敗する。 @param {string} name */
function button(name) {
  const found = [...document.querySelectorAll("button")].filter(
    (one) => one.textContent?.trim().startsWith(name) && !one.closest("[hidden], dialog:not([open])"),
  );
  expect(found).toHaveLength(1);
  return /** @type {HTMLButtonElement} */ (found[0]);
}

/** 見えている案内の文字。見えていなければ null。 @param {string} selector */
function shownText(selector) {
  const found = document.querySelector(selector);
  if (!found || found.closest("[hidden], dialog:not([open])")) return null;
  return found.textContent?.replace(/\s+/g, " ").trim();
}

/** 表示されている演出。合体したマスごとに、番号と粒の数を返す。 */
function shownBursts() {
  return [...document.querySelectorAll(".burst")].map((burst) => {
    const { style } = /** @type {HTMLElement} */ (burst);
    const row = Number(style.getPropertyValue("--row"));
    const cell = row * 4 + Number(style.getPropertyValue("--column"));
    return [cell, burst.querySelectorAll(".particle").length];
  });
}

/** 画面の揺れの幅。揺れていなければ null */
function shownShake() {
  const game = /** @type {HTMLElement} */ (document.querySelector("#game"));
  return game.classList.contains("shaking") ? game.style.getPropertyValue("--shake") : null;
}

const confirmation = () => shownText("dialog");
const ending = () => shownText('.board [role="alert"]');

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
    expect(shownBursts()).toEqual([]);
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
    expect(log).toHaveBeenCalledWith(expect.stringContaining("計算に失敗"), failure);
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

  test("移動の途中で次の操作をしても、前の演出は 1 回だけ出る", () => {
    start(rows([2, 2, 0, 0]));
    press("ArrowLeft");
    expect(shownBursts()).toEqual([]);
    press("ArrowRight");
    expect(shownBursts()).toEqual([[0, 8]]);
    clock.advance(120);
    expect(shownBursts()).toEqual([[0, 8]]);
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
    const init = { pointerId: 1, isPrimary: true, pointerType: "mouse", buttons, clientX: x, clientY: y, ...options };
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

  // マウスの番号は同じままだが、指の番号は、触れるたびに変わる
  test.each([1, 7])("離したことが届かないまま押し直したら、そこから数える (番号 %i)", (pointerId) => {
    const moves = countMoves();
    point("pointerdown", 100, 100);
    point("pointerdown", 300, 100, { pointerId });
    point("pointermove", 310, 100, { pointerId });
    expect(moves()).toBe(0);
    point("pointermove", 324, 100, { pointerId });
    expect(moves()).toBe(1);
  });

  test("2 本目の指は無視し、1 本目の指はそのまま使える", () => {
    const moves = countMoves();
    const second = { pointerId: 2, isPrimary: false, pointerType: "touch" };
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

/** 左に動かすと、右下に 2 が出て終わる盤 */
const LAST_MOVE = rows([2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [0, 8, 16, 32]);
const NEW_GAME = [2, 2, ...Array(14).fill(0)];

describe("W-9 終了を案内する", () => {
  test("動かせなくなると、移動が終わったあとに案内が出る", () => {
    start(LAST_MOVE, { score: 36, best: 40 });
    expect(ending()).toBeNull();
    press("ArrowLeft");
    expect(ending()).toBeNull();
    clock.advance(120);
    expect(ending()).toBe("ゲーム終了 スコア 36 もう一度遊ぶ");
  });

  test("終わったあとは、移動の途中でも、動かす操作を無視する", () => {
    let count = 0;
    start(LAST_MOVE, {
      handle: (request) => {
        count += 1;
        return handle(request);
      },
    });
    press("ArrowLeft");
    press("ArrowUp");
    clock.advance(120);
    const board = shownBoard();
    pressAndWait("ArrowRight");
    expect(count).toBe(1);
    expect(shownBoard()).toEqual(board);
    expect(ending()).not.toBeNull();
  });

  test.each(["もう一度遊ぶ", "最初からやり直す"])("「%s」で、確認なしに新しいゲームになる", (name) => {
    start(LAST_MOVE, { score: 36, best: 40 });
    pressAndWait("ArrowLeft");
    button(name).click();
    expect(confirmation()).toBeNull();
    expect(ending()).toBeNull();
    expect(shownBoard()).toEqual(NEW_GAME);
    expect([shownNumber("スコア"), shownNumber("ベストスコア")]).toEqual([0, 40]);
    // 新しいゲームでは、また動かせる
    pressAndWait("ArrowRight");
    expect(shownBoard()).toEqual(rows([2, 0, 0, 4]));
  });

  test("最後の移動の途中でやり直しても、終了の案内は残らない", () => {
    start(LAST_MOVE);
    press("ArrowLeft");
    button("最初からやり直す").click();
    clock.advance(1000);
    expect(ending()).toBeNull();
    expect(shownBoard()).toEqual(NEW_GAME);
  });
});

describe("W-10 途中でやり直す", () => {
  const BOARD = rows([2, 2, 0, 0], [0, 0, 0, 16]);

  test("確認の画面が出る", () => {
    start(BOARD, { score: 8, best: 20 });
    expect(confirmation()).toBeNull();
    button("最初からやり直す").click();
    expect(confirmation()).toBe("最初からやり直しますか？ 今の盤とスコアは消えます。 やり直す 続ける");
    expect(shownBoard()).toEqual(BOARD);
  });

  test("開いている間は、タイルを動かせない", () => {
    start(BOARD, { score: 8, best: 20 });
    button("最初からやり直す").click();
    pressAndWait("ArrowLeft");
    expect(shownBoard()).toEqual(BOARD);
    expect(shownNumber("スコア")).toBe(8);
  });

  test.each([
    ["「続ける」", () => button("続ける").click()],
    ["Esc", () => pressEscape(/** @type {HTMLDialogElement} */ (document.querySelector("dialog")))],
  ])("%s で元に戻り、続きを遊べる", (_, back) => {
    start(BOARD, { score: 8, best: 20 });
    button("最初からやり直す").click();
    back();
    expect(confirmation()).toBeNull();
    expect(shownBoard()).toEqual(BOARD);
    expect([shownNumber("スコア"), shownNumber("ベストスコア")]).toEqual([8, 20]);
    pressAndWait("ArrowLeft");
    expect(shownNumber("スコア")).toBe(12);
  });

  test("「やり直す」で、ベストスコアを引き継いで新しいゲームになる", () => {
    start(BOARD, { score: 20, best: 20 });
    pressAndWait("ArrowLeft");
    button("最初からやり直す").click();
    button("やり直す").click();
    expect(confirmation()).toBeNull();
    expect(shownBoard()).toEqual(NEW_GAME);
    expect([shownNumber("スコア"), shownNumber("ベストスコア")]).toEqual([0, 24]);
    expect(ending()).toBeNull();
  });

  test("新しいゲームを始められなければ、盤を変えず、記録だけを残す", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    start(BOARD, { handle: () => "{" });
    button("最初からやり直す").click();
    button("やり直す").click();
    expect(shownBoard()).toEqual(BOARD);
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});

describe("W-8 2048 の達成を祝う", () => {
  const celebration = () => shownText('.board [role="status"]');
  /** 左に動かすと 2048 が 1 枚できる。右の 2 組は、そのあとの操作でまた 2048 になる */
  const BEFORE = rows([1024, 1024, 0, 0], [0, 512, 512, 1024]);

  test("2048 ができると、移動が終わったところで表示し、2 秒で消える", () => {
    start(BEFORE);
    expect(celebration()).toBe("");
    press("ArrowLeft");
    clock.advance(119);
    expect(celebration()).toBe("");
    clock.advance(1);
    expect(celebration()).toBe("2048 達成！");
    clock.advance(1999);
    expect(celebration()).toBe("2048 達成！");
    clock.advance(1);
    expect(celebration()).toBe("");
  });

  test("表示の間も動かせる", () => {
    start(BEFORE);
    pressAndWait("ArrowLeft");
    pressAndWait("ArrowDown"); // 2048 は、下の 1024 の上まで動く
    expect(shownBoard()[8]).toBe(2048);
    expect(celebration()).toBe("2048 達成！");
  });

  test("もう一度できたら、2 秒を数え直す", () => {
    start(BEFORE);
    pressAndWait("ArrowLeft"); // 2 行目は 1024, 1024 になる
    clock.advance(1500);
    pressAndWait("ArrowLeft");
    clock.advance(1999);
    expect(celebration()).toBe("2048 達成！");
    clock.advance(1);
    expect(celebration()).toBe("");
  });

  test("すでに 2048 があるだけでは表示しない", () => {
    start(rows([2048, 2, 2, 0]));
    pressAndWait("ArrowLeft");
    expect(celebration()).toBe("");
  });

  test("新しいゲームを始めたら、すぐに消す", () => {
    start(BEFORE);
    press("ArrowLeft");
    button("最初からやり直す").click();
    button("やり直す").click();
    expect(celebration()).toBe("");
    clock.advance(5000);
    expect(celebration()).toBe("");
  });
});

describe("W-12 合体の演出", () => {
  test("合体したマスに、数字に合わせた数の粒が出て、時間がたつと消える", () => {
    start(rows([2, 2, 128, 128], [0, 0, 0, 2]));
    press("ArrowLeft");
    expect(shownBursts()).toEqual([]);
    clock.advance(120);
    // 4 は 480 ミリ秒、256 は 720 ミリ秒
    expect(shownBursts()).toEqual([
      [0, 8],
      [1, 20],
    ]);
    clock.advance(479);
    expect(shownBursts()).toHaveLength(2);
    clock.advance(1);
    expect(shownBursts()).toEqual([[1, 20]]);
    clock.advance(239);
    expect(shownBursts()).toHaveLength(1);
    clock.advance(1);
    expect(shownBursts()).toEqual([]);
  });

  test("光の広がり、粒が飛ぶ距離、長さが、数字の強さになる", () => {
    start(rows([256, 256, 0, 0]));
    pressAndWait("ArrowLeft");
    const burst = /** @type {HTMLElement} */ (document.querySelector(".burst"));
    expect(burst.style.getPropertyValue("--glow")).toBe("44px");
    expect(burst.style.getPropertyValue("--duration")).toBe("760ms");
    expect(burst.dataset.value).toBe("512");
    const ends = [...burst.querySelectorAll(".particle")].map((particle) => {
      const { style } = /** @type {HTMLElement} */ (particle);
      return [parseFloat(style.getPropertyValue("--x")), parseFloat(style.getPropertyValue("--y"))];
    });
    for (const [x = 0, y = 0] of ends) expect(Math.hypot(x, y)).toBeCloseTo(102, 1);
    // すべての粒が、違う向きに、均等に広がる
    expect(new Set(ends.map(String)).size).toBe(22);
    for (const axis of [0, 1]) {
      expect(ends.reduce((sum, end) => sum + (end[axis] ?? 0), 0)).toBeCloseTo(0, 1);
    }
  });

  test("合体のない操作では出ない", () => {
    start(rows([0, 2, 0, 512]));
    pressAndWait("ArrowLeft");
    expect(shownBursts()).toEqual([]);
    expect(shownShake()).toBeNull();
  });

  test("512 で画面が揺れ、時間がたつと止まる", () => {
    start(rows([256, 256, 0, 0]));
    pressAndWait("ArrowLeft");
    expect(shownShake()).toBe("2px");
    expect(
      /** @type {HTMLElement} */ (document.querySelector("#game")).style.getPropertyValue("--shake-time"),
    ).toBe("180ms");
    clock.advance(179);
    expect(shownShake()).toBe("2px");
    clock.advance(1);
    expect(shownShake()).toBeNull();
  });

  test("256 では揺れない", () => {
    start(rows([128, 128, 0, 0]));
    pressAndWait("ArrowLeft");
    expect(shownShake()).toBeNull();
  });

  test("合体が 2 組以上なら、最も大きい数字の揺れを 1 度だけ使う", () => {
    start(rows([256, 256, 1024, 1024], [2, 2, 0, 0]));
    pressAndWait("ArrowLeft");
    expect(shownBursts().map(([cell]) => cell)).toEqual([0, 1, 4]);
    expect(shownShake()).toBe("6px");
    clock.advance(220);
    expect(shownShake()).toBeNull();
  });

  test("揺れの途中で次の揺れが始まったら、次の揺れの長さだけ続ける", () => {
    start(rows([1024, 1024, 0, 0], [256, 256, 0, 0], [0, 0, 512, 0]));
    pressAndWait("ArrowLeft"); // 2048 と 512 と 512。220 ミリ秒揺れる
    clock.advance(50);
    pressAndWait("ArrowUp"); // 512 が 2 枚で 1024。200 ミリ秒揺れる
    expect(shownShake()).toBe("4px");
    clock.advance(60);
    expect(shownShake()).toBe("4px");
    clock.advance(140);
    expect(shownShake()).toBeNull();
  });

  test("揺れの途中で小さい数字が合体しても、揺れは止まらない", () => {
    start(rows([1024, 1024, 0, 0], [2, 4, 0, 0], [2, 8, 0, 0]));
    pressAndWait("ArrowLeft"); // 2048。220 ミリ秒揺れる
    pressAndWait("ArrowUp"); // 2 が 2 枚で 4
    expect(shownBursts().map(([cell]) => cell)).toContain(4);
    clock.advance(99);
    expect(shownShake()).toBe("6px");
    clock.advance(1);
    expect(shownShake()).toBeNull();
  });

  test("「動きを減らす」設定では揺れない。設定は操作のたびに調べる", () => {
    start(rows([256, 256, 0, 0], [0, 0, 256, 256]));
    browser.settings.reducedMotion = true;
    pressAndWait("ArrowLeft");
    expect(shownShake()).toBeNull();
    expect(shownBursts()).toHaveLength(2);
    browser.settings.reducedMotion = false;
    pressAndWait("ArrowUp"); // 512 が 2 枚で 1024
    expect(shownShake()).toBe("4px");
  });
});

describe("W-13 効果音", () => {
  const ON = { best: 0, sound: true };
  const OFF = { best: 0, sound: false };

  test("合体した操作で、最も大きい数字に合わせた高さの短い音が 1 つ鳴る", () => {
    start(rows([2, 2, 32, 32], [4, 4, 0, 0]), { settings: ON });
    press("ArrowLeft");
    // 64 は 2 の 6 乗なので、220 Hz の 2 倍
    expect(browser.tones).toHaveLength(1);
    expect(browser.tones[0]?.frequency).toBeCloseTo(440);
    expect(browser.tones[0]?.seconds).toBeCloseTo(0.12);
    expect(browser.tones[0]?.wave).toBe("triangle");
    // 音割れしない大きさで始まり、鳴り終わるときに、ほぼ聞こえない大きさになる
    const { from = 0, to = 1, seconds } = browser.tones[0]?.fade ?? {};
    expect(from).toBeGreaterThan(0.05);
    expect(from).toBeLessThan(1);
    expect(to).toBeLessThan(0.01);
    expect(seconds).toBeCloseTo(0.12);
  });

  test("数字が大きいほど高い音になる", () => {
    start(rows([2, 2, 0, 0], [0, 0, 1024, 1024]), { settings: ON });
    press("ArrowLeft");
    expect(browser.tones[0]?.frequency).toBeCloseTo(220 * 2 ** (11 / 6));
  });

  test("合体のない操作では鳴らない", () => {
    start(rows([0, 2, 0, 0]), { settings: ON });
    press("ArrowLeft");
    expect(browser.tones).toEqual([]);
  });

  test("オフなら鳴らない", () => {
    start(rows([2, 2, 0, 0]), { settings: OFF });
    press("ArrowLeft");
    expect(shownNumber("スコア")).toBe(4);
    expect(browser.tones).toEqual([]);
  });

  test.each(["pointerdown", "pointerup", "keydown"])(
    "%s のたびに、止まっている音の機能を再開する",
    (type) => {
      start(rows([0, 2, 0, 0]), { settings: ON });
      const act = () => document.body.dispatchEvent(new Event(type, { bubbles: true }));
      expect(browser.contexts).toHaveLength(0);
      act();
      expect(browser.contexts.map((one) => one.state)).toEqual(["running"]);
      act();
      expect(browser.contexts.map((one) => one.resumed)).toEqual([1]);
      // ほかのアプリから戻ったあとのように、止まってしまった場合
      for (const one of browser.contexts) one.state = "interrupted";
      act();
      expect(browser.contexts.map((one) => [one.state, one.resumed])).toEqual([["running", 2]]);
    },
  );

  test("ボタンを押したときも再開する", () => {
    start(rows([0, 2, 0, 0]), { settings: ON });
    button("最初からやり直す").dispatchEvent(new Event("pointerup", { bubbles: true }));
    expect(browser.contexts).toHaveLength(1);
  });

  test("音を作るところで失敗しても、盤は新しくなる", () => {
    browser = installBrowser({ audio: "broken" });
    start(rows([2, 2, 0, 0]), { settings: ON });
    pressAndWait("ArrowLeft");
    expect(shownBoard()[0]).toBe(4);
    expect(shownNumber("スコア")).toBe(4);
  });

  test("音の機能がなくても、ゲームを続けられる", () => {
    browser = installBrowser({ audio: "missing" });
    start(rows([2, 2, 0, 0]), { settings: ON });
    pressAndWait("ArrowLeft");
    expect(shownBoard()).toEqual(rows([4, 2, 0, 0]));
  });

  test("音を再開できなくても、ゲームを続けられる", async () => {
    browser = installBrowser({ audio: "refused" });
    start(rows([2, 2, 0, 0]), { settings: ON });
    pressAndWait("ArrowLeft");
    await Promise.resolve();
    expect(shownBoard()).toEqual(rows([4, 2, 0, 0]));
  });
});

/** 保存されているデータ。1 件だけでなければ失敗する。 @param {ReturnType<typeof createStorage>} storage */
function saved(storage) {
  expect([...storage.data.keys()]).toEqual(["dopa2048"]);
  return JSON.parse(storage.data.get("dopa2048") ?? "");
}

describe("W-7 ベストスコアを保存する", () => {
  const BOARD = rows([2, 2, 0, 0]);

  test("ベストスコアを超えたときに保存する", () => {
    const storage = createStorage();
    start(BOARD, { score: 10, best: 13, storage });
    press("ArrowLeft");
    expect(saved(storage)).toEqual({ version: 1, best: 14, sound: true });
  });

  test("超えていなければ保存しない", () => {
    const storage = createStorage();
    start(BOARD, { score: 10, best: 14, storage });
    pressAndWait("ArrowLeft");
    expect(storage.data.size).toBe(0);
  });

  test.each([
    [13, 14],
    [15, 15],
  ])("ほかのタブが %i を保存していれば、%i になる", (other, expected) => {
    const storage = createStorage();
    start(BOARD, { score: 10, best: 10, storage });
    storage.setItem("dopa2048", JSON.stringify({ version: 1, best: other, sound: false }));
    press("ArrowLeft");
    expect(saved(storage)).toEqual({ version: 1, best: expected, sound: false });
  });

  test.each([0, 2])("版の番号 %i と、この版で定義していない項目は残す", (version) => {
    const before = { version, best: 1, sound: true, theme: "neon" };
    const storage = createStorage({ dopa2048: JSON.stringify(before) });
    start(BOARD, { score: 10, best: 10, storage });
    press("ArrowLeft");
    expect(saved(storage)).toEqual({ ...before, best: 14 });
  });

  test.each(["{", "null", "[1]", "3", '{"version":"1","best":-5,"sound":"on"}', '{"best":1.5}'])(
    "壊れたデータ %s は、正しい形に直す",
    (text) => {
      const storage = createStorage({ dopa2048: text });
      start(BOARD, { score: 10, best: 10, storage });
      press("ArrowLeft");
      expect(saved(storage)).toEqual({ version: 1, best: 14, sound: true });
    },
  );

  test("保存に失敗しても続けられる", () => {
    start(BOARD, { score: 10, best: 10, storage: createBrokenStorage() });
    pressAndWait("ArrowLeft");
    expect(shownBoard()).toEqual(rows([4, 2, 0, 0]));
    expect(shownNumber("ベストスコア")).toBe(14);
  });
});

describe("W-14 効果音の切り替え", () => {
  /** ボタンの状態と文字 */
  const shownSound = () => {
    const toggle = button("効果音");
    return [toggle.getAttribute("aria-pressed"), toggle.textContent?.replace(/\s+/g, " ").trim()];
  };
  const ON = ["true", "効果音 オン"];
  const OFF = ["false", "効果音 オフ"];

  test.each([
    [true, ON],
    [false, OFF],
  ])("渡された設定 (%s) で始まる", (sound, expected) => {
    start(rows([2, 2, 0, 0]), { settings: { best: 0, sound } });
    expect(shownSound()).toEqual(expected);
  });

  test("押すたびに、表示、音、保存した設定が変わる", () => {
    const storage = createStorage({ dopa2048: '{"version":1,"best":70,"sound":true}' });
    start(rows([2, 2, 4, 0]), { best: 70, storage });
    button("効果音").click();
    expect(shownSound()).toEqual(OFF);
    expect(saved(storage)).toEqual({ version: 1, best: 70, sound: false });
    pressAndWait("ArrowLeft"); // [4, 4, 2, 0] になる
    expect(browser.tones).toEqual([]);

    button("効果音").click();
    expect(shownSound()).toEqual(ON);
    expect(saved(storage)).toEqual({ version: 1, best: 70, sound: true });
    pressAndWait("ArrowLeft");
    expect(browser.tones).toHaveLength(1);
  });

  test("確認中も表示され、終了後も押せる", () => {
    const storage = createStorage();
    start(LAST_MOVE, { storage });
    button("最初からやり直す").click();
    expect(shownSound()).toEqual(ON);
    button("続ける").click();
    pressAndWait("ArrowLeft");
    expect(ending()).not.toBeNull();
    button("効果音").click();
    expect(shownSound()).toEqual(OFF);
    expect(saved(storage).sound).toBe(false);
  });

  test("保存に失敗しても、切り替えられる", () => {
    start(rows([2, 2, 0, 0]), { storage: createBrokenStorage() });
    button("効果音").click();
    expect(shownSound()).toEqual(OFF);
  });
});

describe("W-15 画面の文字と役割", () => {
  /** @param {string} selector */
  const texts = (selector) =>
    [...document.querySelectorAll(`#game ${selector}`)].map((one) =>
      one.textContent?.replace(/\s+/g, " ").trim(),
    );

  test("名前が見出しにあり、文字が設計の表と合う", () => {
    start(LAST_MOVE, { score: 36, best: 40 });
    pressAndWait("ArrowLeft");
    expect(texts("h1")).toEqual(["dopa2048"]);
    expect(texts('[role="group"][aria-label*="スコア"]')).toEqual(["スコア 36", "ベストスコア 40"]);
    expect(texts("header button")).toEqual(["効果音 オン", "最初からやり直す"]);
    expect(texts('.board[role="group"][aria-label="盤"] .tile')).toHaveLength(16);
    expect(texts('.board [role="alert"] :is(p, button)')).toEqual([
      "ゲーム終了",
      "スコア 36",
      "もう一度遊ぶ",
    ]);
    expect(texts("dialog :is(p, button)")).toEqual([
      "最初からやり直しますか？",
      "今の盤とスコアは消えます。",
      "やり直す",
      "続ける",
    ]);
  });

  test("タイルと演出は、数字に合わせた色になるように、数字を持つ", () => {
    start(rows([2, 2, 131072, 0]));
    pressAndWait("ArrowLeft");
    const values = [...document.querySelectorAll(".tile, .burst")].map(
      (one) => /** @type {HTMLElement} */ (one).dataset.value,
    );
    expect(values).toEqual(["4", "131072", "2", "4"]);
  });
});
