// 画面のテストで使う、時計、保存先、本物の MicroPython。
import { loadMicroPython } from "@micropython/micropython-webassembly-pyscript";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { connectRules } from "../../web/js/runtime.js";

const WASM = join(
  import.meta.dirname,
  "../../node_modules/@micropython/micropython-webassembly-pyscript/micropython.wasm",
);

/** テストが時間を進める時計。 */
export function createClock() {
  let now = 0;
  let nextId = 1;
  /** @type {Map<number, { at: number, run: () => void }>} */
  const timers = new Map();

  /** @param {number} until */
  function nextDue(until) {
    return [...timers]
      .filter(([, timer]) => timer.at <= until)
      .sort(([idA, a], [idB, b]) => a.at - b.at || idA - idB)[0];
  }

  return {
    /** @param {() => void} run @param {number} ms */
    setTimeout(run, ms) {
      const id = nextId++;
      timers.set(id, { at: now + ms, run });
      return id;
    },
    /** @param {number} id */
    clearTimeout(id) {
      timers.delete(id);
    },
    /** 時間を進め、その間に予定されていた処理を、時刻の順に行う。 @param {number} ms */
    advance(ms) {
      const until = now + ms;
      for (let due = nextDue(until); due; due = nextDue(until)) {
        const [id, timer] = due;
        timers.delete(id);
        now = timer.at;
        timer.run();
      }
      now = until;
    },
  };
}

/** 中身を `data` で調べられる保存先。 @param {Record<string, string>} [initial] */
export function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    /** @param {string} key */
    getItem: (key) => data.get(key) ?? null,
    /** @param {string} key @param {string} value */
    setItem: (key, value) => void data.set(key, value),
  };
}

/** 読むときも書くときも、必ず失敗する保存先。 */
export function createBrokenStorage() {
  const fail = () => {
    throw new DOMException("保存できません", "SecurityError");
  };
  return { getItem: fail, setItem: fail };
}

/** npm のファイルから本物の MicroPython を起動し、渡されたプログラムと組にして返す。 @param {string} source */
export async function loadParts(source) {
  return { interpreter: await loadMicroPython({ url: WASM }), source };
}

/** `web/index.html` を新しいページとして開く。前のテストのページと、そこに付いた処理は捨てる。 */
export function openPage() {
  const html = readFileSync(join(import.meta.dirname, "../../web/index.html"), "utf8");
  const page = new DOMParser().parseFromString(html, "text/html").documentElement;
  for (const element of page.querySelectorAll("script, style")) element.remove();
  document.replaceChild(document.adoptNode(page), document.documentElement);
  return document.documentElement;
}

/** 本物のルールのプログラム。 */
export const RULES = readFileSync(
  join(import.meta.dirname, "../../rules/dopa2048_rules.py"),
  "utf8",
);

/** 本物の MicroPython で動かす、本物のルールの入口。 */
export async function loadRules() {
  return connectRules(await loadParts(RULES));
}

/**
 * 新しいタイルの出方を決める乱数。`draws` を使い切ったあとは、最初の空いているマスに 2 を出す。
 * @param {{ cell: number, value: number }[]} [draws]
 */
export function createRandom(draws = []) {
  const values = draws.flatMap(({ cell, value }) => [(cell + 0.5) / 720720, (value + 0.5) / 10]);
  let next = 0;
  return () => values[next++] ?? (next % 2 === 1 ? 0 : 0.15);
}
