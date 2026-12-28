// 組み立てたページを、本物の HTTP で配信し、Chromium で確かめるテスト。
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

const SIZES = [
  { width: 360, height: 640 },
  { width: 667, height: 375 },
  { width: 1280, height: 720 },
];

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

test.describe("B-1 開いて遊ぶ", { tag: "@boundary" }, () => {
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
      await page.goto("./");
      await expect(page.getByRole("alert")).toContainText("読み込みに失敗しました");
      await expect(page.getByRole("heading", { name: "dopa2048" })).toBeHidden();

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
      await expect(page.getByRole("alert")).toContainText("読み込みに失敗しました");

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
      await expect(page.getByRole("alert")).toContainText("読み込みに失敗しました");
    });
  }

  test("応答が返らないときは、60 秒後に案内が出る", async ({ page }) => {
    await page.clock.install();
    await page.route("**/board-view.js", () => {});
    await page.goto("./", { waitUntil: "commit" });
    await expect(page.getByRole("status")).toHaveText("読み込み中…");

    await page.clock.runFor(59_000);
    await expect(page.getByRole("status")).toBeVisible();
    await page.clock.runFor(1_000);
    await expect(page.getByRole("alert")).toContainText("読み込みに失敗しました");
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
    await page.goto("./");
    const best = page.getByRole("group", { name: "ベストスコア" });
    const sound = page.getByRole("button", { name: "効果音" });
    await expect(sound).toHaveAttribute("aria-pressed", "true");
    await sound.click();
    // 点が入るまで動かす。左と下を交互に押すと、数回のうちに同じ数字が合体する
    await expect(async () => {
      await page.keyboard.press("ArrowLeft");
      await page.keyboard.press("ArrowDown");
      await expect(best).not.toHaveText(/スコア\s*0\s*$/, { timeout: 200 });
    }).toPass();
    const reached = await best.innerText();

    await page.reload();
    await expect(page.getByRole("group", { name: "スコア", exact: true })).toHaveText(/スコア\s*0\s*$/);
    expect(await best.innerText()).toBe(reached);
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
