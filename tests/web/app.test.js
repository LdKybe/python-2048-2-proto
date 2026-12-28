// 読み込みから、ゲームを始めるまで (startApp) のテスト。本物の MicroPython とルールを使う。
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { startApp } from "../../web/js/app.js";
import { installBrowser } from "./browser.js";
import { createBrokenStorage, createClock, createRandom, createStorage, loadParts, openPage, RULES } from "./helpers.js";

/** @typedef {import("../../web/js/types.js").AppDeps} AppDeps */

/** @type {ReturnType<typeof vi.spyOn>} */
let log;

beforeEach(() => {
  installBrowser();
  log = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  log.mockRestore();
});

/** ページを開いて始める。 @param {Partial<AppDeps>} [deps] */
function start(deps = {}) {
  const page = openPage();
  const done = startApp(page, {
    fetchParts: () => loadParts(RULES),
    storage: createStorage(),
    clock: createClock(),
    random: createRandom(),
    ...deps,
  });
  return { page, done };
}

const tiles = () => [...document.querySelectorAll(".tile")].map((tile) => tile.textContent);

describe("W-1 読み込みが終わったら始める", () => {
  test("終わるまで読み込み中のままで、終わると新しいゲームになる", async () => {
    /** @type {() => void} */
    let finish = () => {};
    const waiting = new Promise((resolve) => {
      finish = () => resolve(undefined);
    });
    const { page, done } = start({
      fetchParts: async () => {
        await waiting;
        return loadParts(RULES);
      },
    });
    expect(page.dataset.phase).toBe("loading");
    expect(page.querySelector('.loading[role="status"]')?.textContent?.trim()).toBe("読み込み中…");
    expect(tiles()).toEqual([]);

    finish();
    await done;
    expect(page.dataset.phase).toBe("playing");
    expect(tiles()).toEqual(["2", "2"]);
    expect(log).not.toHaveBeenCalled();
  });
});

describe("W-2 失敗したら案内を出す", () => {
  test("取得に失敗したとき", async () => {
    const reason = new Error("offline");
    const { page, done } = start({ fetchParts: () => Promise.reject(reason) });
    await done;
    expect(page.dataset.phase).toBe("failed");
    expect(log).toHaveBeenCalledWith(expect.stringContaining("始められませんでした"), reason);

    const notice = page.querySelector('.failed[role="alert"]');
    expect(notice?.textContent?.replace(/\s+/g, " ").trim()).toBe(
      "読み込みに失敗しました 通信の状態を確かめて、もう一度お試しください。 もう一度読み込む",
    );
    expect(notice?.querySelector("button")?.textContent).toBe("もう一度読み込む");
  });

  test.each([
    ["プログラムとして読めない", "def handle(:"],
    ["入口がない", "import json"],
    ["最初の計算でエラーになる", "def handle(request):\n    raise ValueError('broken')"],
  ])("読み込んだルールが壊れているとき: %s", async (_, source) => {
    const { page, done } = start({ fetchParts: () => loadParts(source) });
    await done;
    expect(page.dataset.phase).toBe("failed");
    expect(log).toHaveBeenCalledOnce();
  });

  test("先に失敗の案内が出ていれば、読み込みが終わっても始めない", async () => {
    const { page, done } = start();
    page.dataset.phase = "failed";
    await done;
    expect(page.dataset.phase).toBe("failed");
    expect(tiles()).toEqual([]);
    expect(log).not.toHaveBeenCalled();
  });
});

describe("W-3 保存した記録と設定で始める", () => {
  const best = () => document.querySelector('[data-part="best"]')?.textContent;
  const sound = () => document.querySelector('[data-part="sound"]')?.getAttribute("aria-pressed");

  test.each([
    ["保存した値", '{"version":1,"best":1234,"sound":false}', "1234", "false"],
    ["初めて開いた", null, "0", "true"],
    ["JSON でない", "{best", "0", "true"],
    ["項目がない", "{}", "0", "true"],
    ["型が違う", '{"best":"12","sound":"off"}', "0", "true"],
    ["整数でない", '{"best":1.5,"sound":true}', "0", "true"],
    ["一方だけ型が違う", '{"best":-1,"sound":false}', "0", "false"],
    ["配列", "[1]", "0", "true"],
    ["null", "null", "0", "true"],
  ])("%s", async (_, saved, expectedBest, expectedSound) => {
    const storage = createStorage();
    if (saved !== null) storage.setItem("dopa2048", saved);
    const { page, done } = start({ storage });
    await done;
    expect(page.dataset.phase).toBe("playing");
    expect([best(), sound()]).toEqual([expectedBest, expectedSound]);
  });

  test("保存先を使えなくても始まる", async () => {
    const { page, done } = start({ storage: createBrokenStorage() });
    await done;
    expect(page.dataset.phase).toBe("playing");
    expect([best(), sound()]).toEqual(["0", "true"]);
  });
});
