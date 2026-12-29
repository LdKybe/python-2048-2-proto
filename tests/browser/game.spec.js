// 組み立てたページを、本物の HTTP で配信し、Chromium で確かめるテスト。
import { readdirSync, readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { expect, test } from "@playwright/test";

/** @typedef {import("@playwright/test").Page} Page */

/** 2 から 131072 までの 17 種類を、2 枚の盤に分けたもの */
const VALUES = Array.from({ length: 17 }, (_, i) => 2 ** (i + 1));
const BOARDS = [VALUES.slice(0, 16), VALUES.slice(1).reverse()];

/** 設計の表の色。数字ごとの、文字と背景 @type {Record<number, [string, string]>} */
const COLORS = {
  2: ["#7AE9FF", "#0C2B31"],
  4: ["#7AFFE9", "#0C312B"],
  8: ["#7AFFBD", "#0C311F"],
  16: ["#7AFF7A", "#0C310C"],
  32: ["#C8FF7A", "#22310C"],
  64: ["#FFF47A", "#312E0C"],
  128: ["#FFCE7A", "#31230C"],
  256: ["#FFAB7A", "#311A0C"],
  512: ["#FF7A9C", "#310C15"],
  1024: ["#FF7AD3", "#310C25"],
  2048: ["#0B0B1A", "#F47AFF"],
  4096: ["#0B0B1A", "#BD7AFF"],
  8192: ["#0B0B1A", "#857AFF"],
  16384: ["#0B0B1A", "#7AB2FF"],
  32768: ["#0B0B1A", "#7ADEFF"],
  65536: ["#0B0B1A", "#FFFF7A"],
  131072: ["#0B0B1A", "#FF7A7A"],
};

/** @param {string} hex */
function rgb(hex) {
  return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
}

/** WCAG の、2 色の明るさの比。 @param {number[]} one @param {number[]} other */
function contrast(one, other) {
  const [light = 0, dark = 0] = [one, other]
    .map((color) => {
      const [r = 0, g = 0, b = 0] = color.map((part) => {
        const share = part / 255;
        return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    })
    .sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

/** ページを開き、遊べるようになるまで待つ。 @param {Page} page */
async function open(page) {
  await page.goto("./");
  await expect(page.locator('html[data-phase="playing"]')).toBeAttached();
}

/** 配信された `game-screen.js` で、決まった盤を表示する。 @param {Page} page @param {number[]} board */
async function showBoard(page, board) {
  await page.evaluate(async (cells) => {
    const main = /** @type {HTMLScriptElement} */ (document.querySelector('script[type="module"]'));
    const { mountGame } = await import(new URL("game-screen.js", main.src).href);
    mountGame(document.querySelector("#game"), {
      handle: () => "",
      first: {
        state: { board: cells, score: 3_932_100, best: 3_932_100 },
        over: false,
        changed: true,
        made2048: false,
        motions: [],
        merges: [],
        spawned: [],
      },
      settings: { best: 3_932_100, sound: true },
      storage: localStorage,
      clock: window,
      random: Math.random,
    });
  }, board);
  await expect(page.locator(".tile")).toHaveCount(board.filter(Boolean).length);
}

/** 表示されているタイルの、色と大きさ。 @param {Page} page */
function measureTiles(page) {
  return page.locator(".tile").evaluateAll((tiles) =>
    tiles.map((tile) => {
      const style = getComputedStyle(tile);
      const range = document.createRange();
      range.selectNodeContents(tile);
      const text = range.getBoundingClientRect();
      const box = tile.getBoundingClientRect();
      const numbers = (/** @type {string} */ color) => color.match(/\d+/g)?.map(Number) ?? [];
      return {
        value: Number(tile.textContent),
        ink: numbers(style.color),
        back: numbers(style.backgroundColor),
        fontSize: parseFloat(style.fontSize),
        fits:
          text.left >= box.left + 2 &&
          text.right <= box.right - 2 &&
          text.top >= box.top &&
          text.bottom <= box.bottom,
      };
    }),
  );
}

/** ページをスクロールせずに、遊ぶ画面の部品がすべて見えるか。 @param {Page} page */
function isWholePageVisible(page) {
  return page.evaluate(() => {
    const { scrollWidth, scrollHeight } = document.documentElement;
    const parts = [...document.querySelectorAll("h1, .score, header button, .board")];
    return (
      scrollWidth <= innerWidth &&
      scrollHeight <= innerHeight &&
      parts.length === 6 &&
      parts.every((part) => {
        const { left, top, right, bottom } = part.getBoundingClientRect();
        return left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight;
      })
    );
  });
}

/** 完了の条件にある 3 つ、読みやすさを保証する最小の 3 つ、そのほかの小さい画面 */
const SIZES = [
  { width: 360, height: 640 },
  { width: 667, height: 375 },
  { width: 1280, height: 720 },
  { width: 320, height: 400 },
  { width: 480, height: 320 },
  { width: 568, height: 232 },
  { width: 512, height: 384 },
  { width: 640, height: 280 },
  { width: 320, height: 568 },
  { width: 640, height: 480 },
];

/** 本物の時計で動く `clock` */
const REAL_CLOCK =
  "{ setTimeout: (run, ms) => setTimeout(run, ms), clearTimeout: (id) => clearTimeout(id) }";

/**
 * 本物のルールで、決まった盤から始める。
 * @param {Page} page @param {number[]} board @param {string} [clock] `clock` に渡す JavaScript の式
 */
async function openBoard(page, board, clock = REAL_CLOCK) {
  const first = {
    state: { board, score: 0, best: 0 },
    over: false,
    changed: true,
    made2048: false,
    motions: [],
    merges: [],
    spawned: [],
  };
  const body = `
    import { mountGame } from "./game-screen.js";
    import { connectRules, fetchParts } from "./runtime.js";
    mountGame(document.querySelector("#game"), {
      handle: connectRules(await fetchParts(new URL(".", import.meta.url))),
      first: ${JSON.stringify(first)},
      settings: { best: 0, sound: false },
      storage: localStorage,
      clock: ${clock},
      random: Math.random,
    });
    document.documentElement.dataset.phase = "playing";`;
  await page.route("**/main.js", (route) => route.fulfill({ contentType: "text/javascript", body }));
  await open(page);
}

test.describe("B-5 見た目", { tag: "@boundary" }, () => {
  for (const viewport of SIZES) {
    test(`${viewport.width}×${viewport.height} で、色と数字が読みやすい`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await open(page);
      const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(background).toBe("rgb(11, 11, 26)");

      for (const board of BOARDS) {
        await showBoard(page, board);
        expect(await isWholePageVisible(page)).toBe(true);
        for (const { value, ink, back, fontSize, fits } of await measureTiles(page)) {
          const [text = "", tile = ""] = COLORS[value] ?? [];
          expect([value, ink, back]).toEqual([value, rgb(text), rgb(tile)]);
          expect([value, fits]).toEqual([value, true]);
          expect(fontSize).toBeGreaterThanOrEqual(16);
          expect(contrast(ink, back)).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  }
});

test.describe("B-5 演出のあいだ", { tag: "@boundary" }, () => {
  for (const viewport of SIZES) {
    test(`${viewport.width}×${viewport.height} で、合体の演出がページからはみ出さない`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const row = [0, 0, 1024, 1024];
      await openBoard(page, [...row, ...Array(8).fill(0), ...row]);
      await page.keyboard.press("ArrowRight");
      await expect(page.locator(".particle").first()).toBeAttached();
      expect(await isWholePageVisible(page)).toBe(true);
      // 時間がたつのを待たず、演出を少しずつ進めて測る
      const sizes = await page.evaluate(() => {
        const seen = new Set();
        const animations = document.getAnimations();
        for (const one of animations) one.pause();
        for (let at = 0; at <= 1000; at += 20) {
          for (const one of animations) one.currentTime = at;
          const { scrollWidth, scrollHeight } = document.documentElement;
          seen.add([scrollWidth, scrollHeight, innerWidth, innerHeight].join());
        }
        return [...seen];
      });
      const { width, height } = viewport;
      expect(sizes).toEqual([[width, height, width, height].join()]);
    });
  }

  test("タイルは 120 ミリ秒かけて滑らかに動く", async ({ page }) => {
    await openBoard(page, [0, 0, 0, 2, ...Array(12).fill(0)]);
    const moving = await page.evaluate(() => {
      const press = new KeyboardEvent("keydown", { code: "ArrowLeft", bubbles: true });
      document.body.dispatchEvent(press);
      return document
        .getAnimations()
        .filter((one) => one instanceof CSSTransition)
        .map((one) => [one.transitionProperty, one.effect?.getComputedTiming().duration]);
    });
    expect(moving).toEqual([["translate", 120]]);
  });
});

test.describe("B-6 続けて起きる演出", { tag: "@boundary" }, () => {
  /**
   * 左に動かして 2048 を作り、その演出が `at` ミリ秒まで進んだところで、上に動かした演出を始める。
   * 時計と演出をページの中で同時に進めるので、実際の時間には左右されない。
   * @param {Page} page @param {number[]} board @param {string} selector 演出の付く要素 @param {number} at
   */
  async function overlap(page, board, selector, at) {
    await page.addInitScript(() => {
      let now = 0;
      let lastId = 0;
      /** @type {Map<number, { at: number, run: () => void }>} */
      const timers = new Map();
      Object.assign(window, {
        testClock: {
          setTimeout(/** @type {() => void} */ run, /** @type {number} */ ms) {
            timers.set((lastId += 1), { at: now + ms, run });
            return lastId;
          },
          clearTimeout: (/** @type {number} */ id) => timers.delete(id),
          advance(/** @type {number} */ ms) {
            now += ms;
            for (const [id, timer] of [...timers].sort(([, a], [, b]) => a.at - b.at)) {
              if (timer.at <= now && timers.delete(id)) timer.run();
            }
          },
        },
      });
    });
    await openBoard(page, board, "window.testClock");
    return page.evaluate(
      ([target, elapsed]) => {
        const { testClock } = /** @type {any} */ (window);
        const element = /** @type {HTMLElement} */ (document.querySelector(target));
        const press = (/** @type {string} */ code) =>
          document.body.dispatchEvent(new KeyboardEvent("keydown", { code, bubbles: true }));
        const look = () => {
          const [animation] = element.getAnimations();
          return {
            state: animation?.playState,
            time: Number(animation?.currentTime),
            duration: animation?.effect?.getComputedTiming().duration,
          };
        };
        const goTo = (/** @type {number} */ time) => {
          for (const one of element.getAnimations()) one.currentTime = time;
          return Number(getComputedStyle(element).opacity);
        };

        press("ArrowLeft");
        testClock.advance(120);
        // 次の操作は、タイルが動く 120 ミリ秒だけ前に始める
        testClock.advance(elapsed - 120);
        press("ArrowUp");
        goTo(elapsed);
        const before = look();
        testClock.advance(120);
        const after = look();
        const { duration } = after;
        const middle = goTo(Number(duration) / 2);
        testClock.advance(Number(duration) - 1);
        const nearEnd = [element.className, element.textContent];
        testClock.advance(1);
        const end = [element.className, element.textContent];
        return { before, after, middle, nearEnd, end };
      },
      /** @type {const} */ ([selector, at]),
    );
  }

  test("達成の表示の途中で次の 2048 ができると、最初から 2 秒見せる", async ({ page }) => {
    const board = [1024, 1024, 0, 0, 512, 512, 0, 0, 1024, 0, 0, 0, 0, 0, 0, 0];
    const seen = await overlap(page, board, ".celebration", 1500);
    expect(seen.before).toEqual({ state: "running", time: 1500, duration: 2000 });
    expect(seen.after).toEqual({ state: "running", time: 0, duration: 2000 });
    expect(seen.middle).toBe(1);
    expect(seen.nearEnd[1]).toBe("2048 達成！");
    expect(seen.end[1]).toBe("");
  });

  test("揺れの途中で次の揺れが始まると、最初から次の長さだけ揺れる", async ({ page }) => {
    // 2048 は 220 ミリ秒、次の 1024 は 200 ミリ秒
    const board = [1024, 1024, 0, 0, 512, 0, 0, 0, 512, 0, 0, 0, 0, 0, 0, 0];
    const seen = await overlap(page, board, "#game", 200);
    expect(seen.before).toEqual({ state: "running", time: 200, duration: 220 });
    expect(seen.after).toEqual({ state: "running", time: 0, duration: 200 });
    expect(seen.nearEnd[0]).toBe("shaking");
    expect(seen.end[0]).toBe("");
  });
});

/** タイルのあるマスの番号と数字。 @param {Page} page */
function shownTiles(page) {
  return page.locator(".tile").evaluateAll((tiles) =>
    Object.fromEntries(
      tiles.map((tile) => {
        const { style } = /** @type {HTMLElement} */ (tile);
        const cell =
          Number(style.getPropertyValue("--row")) * 4 + Number(style.getPropertyValue("--column"));
        return [cell, Number(tile.textContent)];
      }),
    ),
  );
}

/** @typedef {[x: number, y: number]} Point */

/** 盤の外 (見出し) から始めるドラッグ。 @param {Page} page @param {Point} distance */
async function drag(page, [dx, dy]) {
  const { x, y } = await titlePoint(page);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy, { steps: 5 });
  await page.mouse.up();
}

/** ブラウザーに指の操作を送る。スクロールや拡大も、本物の指と同じように起きる。 @param {Page} page @param {Point} distance */
async function swipe(page, [dx, dy]) {
  const { x, y } = await titlePoint(page);
  const session = await page.context().newCDPSession(page);
  const send = (/** @type {"touchStart" | "touchMove" | "touchEnd"} */ type, /** @type {Point[]} */ points) =>
    session.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map(([left, top]) => ({ x: left, y: top })),
    });
  await send("touchStart", [[x, y]]);
  for (const part of [0.25, 0.5, 0.75, 1]) await send("touchMove", [[x + dx * part, y + dy * part]]);
  await send("touchEnd", []);
}

/** @param {Page} page */
async function titlePoint(page) {
  const box = await page.getByRole("heading", { name: "dopa2048" }).boundingBox();
  if (!box) throw new Error("見出しが見えない");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** 新しいタイルが、いつも最初の空いたマスに 2 で出るようにして開く。 @param {Page} page */
async function openWithFixedTiles(page) {
  await page.addInitScript(() => {
    // 場所と数字を決める乱数が、交互に使われる
    let count = 0;
    Math.random = () => (count++ % 2 === 0 ? 0 : 0.5);
  });
  await open(page);
  expect(await shownTiles(page)).toEqual({ 0: 2, 1: 2 });
}

/** 「続ける」で盤が残り、「やり直す」で新しいゲームになる。 @param {Page} page */
async function chooseBoth(page) {
  const score = page.getByRole("group", { name: "スコア", exact: true });
  const restart = page.getByRole("button", { name: "最初からやり直す" });
  const before = await shownTiles(page);
  await restart.click();
  await expect(page.getByRole("dialog", { name: "最初からやり直しますか？" })).toBeVisible();
  await page.getByRole("dialog").getByRole("button", { name: "続ける" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await shownTiles(page)).toEqual(before);
  await expect(score).toHaveText(/スコア\s*8\s*$/);

  await restart.click();
  await page.getByRole("dialog").getByRole("button", { name: "やり直す" }).click();
  await expect(score).toHaveText(/スコア\s*0\s*$/);
  expect(await shownTiles(page)).toEqual({ 0: 2, 1: 2 });
}

test.describe("B-1 開いて遊ぶ", { tag: "@boundary" }, () => {
  test("PC の画面の大きさで、キーとドラッグで遊べる。配信元以外と通信しない", async ({
    page,
    baseURL,
  }) => {
    /** @type {string[]} */
    const requests = [];
    page.on("request", (request) => requests.push(request.url()));
    await page.setViewportSize({ width: 1280, height: 720 });
    await openWithFixedTiles(page);

    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => shownTiles(page)).toEqual({ 0: 4, 1: 2 });
    await page.keyboard.press("s");
    await expect.poll(() => shownTiles(page)).toEqual({ 0: 2, 12: 4, 13: 2 });
    await drag(page, [60, 5]);
    await expect.poll(() => shownTiles(page)).toEqual({ 0: 2, 3: 2, 14: 4, 15: 2 });
    await drag(page, [5, -60]);
    await expect.poll(() => shownTiles(page)).toEqual({ 0: 2, 1: 2, 2: 4, 3: 4 });
    await chooseBoth(page);

    expect(requests.length).toBeGreaterThan(4);
    expect(requests.filter((url) => !url.startsWith(String(baseURL)))).toEqual([]);
  });

  test("配信物を圧縮した合計が 400 KB 以下", () => {
    const files = readdirSync("dist", { recursive: true })
      .map((name) => `dist/${name}`)
      .filter((path) => statSync(path).isFile());
    expect(files.length).toBeGreaterThan(4);
    const total = files.reduce((sum, path) => sum + gzipSync(readFileSync(path)).length, 0);
    console.log(`圧縮した合計: ${total} バイト`);
    expect(total).toBeLessThanOrEqual(400_000);
  });

  test.describe("スマートフォン", () => {
    test.use({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });

    test("スワイプで遊べる。ページは動かない", async ({ page }) => {
      await openWithFixedTiles(page);
      await swipe(page, [-60, 5]);
      await expect.poll(() => shownTiles(page)).toEqual({ 0: 4, 1: 2 });
      await swipe(page, [5, 200]);
      await expect.poll(() => shownTiles(page)).toEqual({ 0: 2, 12: 4, 13: 2 });
      await swipe(page, [60, 5]);
      await expect.poll(() => shownTiles(page)).toEqual({ 0: 2, 3: 2, 14: 4, 15: 2 });
      await swipe(page, [5, -60]);
      await expect.poll(() => shownTiles(page)).toEqual({ 0: 2, 1: 2, 2: 4, 3: 4 });
      expect(await page.evaluate(() => [scrollX, scrollY, visualViewport?.scale])).toEqual([0, 0, 1]);
      await chooseBoth(page);
    });
  });

  for (const viewport of SIZES) {
    test(`${viewport.width}×${viewport.height} で、確認の画面が効果音のボタンを隠さない`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await open(page);
      await page.getByRole("button", { name: "最初からやり直す" }).click();
      const dialog = await page.getByRole("dialog").boundingBox();
      const sound = await page.locator('[data-part="sound"]').boundingBox();
      if (!dialog || !sound) throw new Error("確認の画面か、効果音のボタンが見えない");
      expect(
        dialog.x >= sound.x + sound.width ||
          dialog.x + dialog.width <= sound.x ||
          dialog.y >= sound.y + sound.height ||
          dialog.y + dialog.height <= sound.y,
      ).toBe(true);
      expect(dialog.y + dialog.height).toBeLessThanOrEqual(viewport.height);
    });
  }
});

/** 失敗の案内とボタンだけが、スクロールせずに見えている。 @param {Page} page */
async function expectOnlyFailure(page) {
  await expect(page.getByRole("alert")).toContainText("読み込みに失敗しました");
  await expect(page.getByRole("button", { name: "もう一度読み込む" })).toBeInViewport({ ratio: 1 });
  await expect(page.getByText("読み込み中…")).toBeHidden();
  await expect(page.getByRole("heading", { name: "dopa2048" })).toBeHidden();
}

test.describe("B-2 MicroPython を取得できない", { tag: "@boundary" }, () => {
  for (const [name, file, fail] of /** @type {const} */ ([
    ["通信が切れた", "**/micropython.wasm", { abort: true }],
    ["応答の状態が成功でない", "**/dopa2048_rules.py", { abort: false }],
  ])) {
    test(`${name}ときに案内が出て、ボタンを押すと遊べる`, async ({ page }) => {
      await page.route(file, async (route) => {
        if (fail.abort) return route.abort();
        // 中身は正しいままで、状態だけを変える
        return route.fulfill({ response: await route.fetch(), status: 500 });
      });
      /** @type {string[]} */
      const errors = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      await page.goto("./");
      await expectOnlyFailure(page);
      if (!fail.abort) {
        // ブラウザーが自動で出すエラーには、ファイルの URL がない
        const reasons = errors.filter((text) => /dopa2048_rules\.py.*500/.test(text));
        expect(reasons).toHaveLength(1);
      }

      await page.unroute(file);
      await page.getByRole("button", { name: "もう一度読み込む" }).click();
      await expect(page.locator(".tile")).toHaveCount(2);
      await expect(page.getByRole("alert")).toBeHidden();
    });
  }
});

test.describe("B-3 JavaScript のファイルが届かない", { tag: "@boundary" }, () => {
  // 最初に読み込む main.js と、そこから読み込むファイルのどちらでも、案内を出す
  for (const file of ["**/main.js", "**/board-view.js"]) {
    test(`${file} の取得に失敗すると、すぐに案内が出る`, async ({ page }) => {
      await page.route(file, (route) => route.abort());
      await page.goto("./");
      await expectOnlyFailure(page);

      await page.unroute(file);
      await page.getByRole("button", { name: "もう一度読み込む" }).click();
      await expect(page.locator(".tile")).toHaveCount(2);
    });
  }

  for (const [name, body] of /** @type {const} */ ([
    ["エラー", "throw new Error('broken');"],
    ["非同期の処理のエラー", "Promise.reject(new Error('broken'));"],
  ])) {
    test(`処理されない${name}が起きると、すぐに案内が出る`, async ({ page }) => {
      await page.route("**/main.js", (route) =>
        route.fulfill({ contentType: "text/javascript", body }),
      );
      await page.goto("./");
      await expectOnlyFailure(page);
    });
  }

  test("応答が返らないときは、60 秒後に案内が出る", async ({ page }) => {
    await page.clock.install();
    await page.route("**/board-view.js", () => {});
    await page.goto("./", { waitUntil: "commit" });
    await expect(page.getByRole("status")).toHaveText("読み込み中…");
    await expect(page.getByRole("status")).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("alert")).toBeHidden();
    await expect(page.getByRole("heading", { name: "dopa2048" })).toBeHidden();

    // この時計は、実際の時間でも進むので、60 秒までに余裕を残す
    await page.clock.runFor(50_000);
    expect(await page.getByRole("alert").isVisible()).toBe(false);
    await page.clock.runFor(10_000);
    await expectOnlyFailure(page);
  });

  test("始まったあとは、60 秒を過ぎても、エラーが起きても変わらない", async ({ page }) => {
    await page.clock.install();
    await page.goto("./");
    await expect(page.locator(".tile")).toHaveCount(2);

    await page.clock.runFor(61_000);
    await page.evaluate(() => {
      window.dispatchEvent(new ErrorEvent("error"));
    });
    await expect(page.locator(".tile")).toHaveCount(2);
    await expect(page.getByRole("alert")).toBeHidden();
  });
});

test.describe("B-4 記録と設定を残す", { tag: "@boundary" }, () => {
  test("開き直しても、ベストスコアと効果音の設定が残る", async ({ page }) => {
    await openWithFixedTiles(page);
    const best = page.getByRole("group", { name: "ベストスコア" });
    const sound = page.getByRole("button", { name: "効果音" });
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    await page.keyboard.press("ArrowLeft");
    await expect(best).toHaveText(/スコア\s*4\s*$/);

    await page.reload();
    await expect(page.getByRole("group", { name: "スコア", exact: true })).toHaveText(/スコア\s*0\s*$/);
    await expect(best).toHaveText(/スコア\s*4\s*$/);
    await expect(sound).toHaveAttribute("aria-pressed", "false");
  });

  test("保存先を参照するとエラーになるブラウザーでも遊べる", async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("denied", "SecurityError");
        },
      });
    });
    await page.goto("./");
    await expect(page.locator(".tile")).toHaveCount(2);
  });
});
