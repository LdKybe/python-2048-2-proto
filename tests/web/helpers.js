// 画面のテストで使う、時計、保存先、本物の MicroPython。
import { loadMicroPython } from "@micropython/micropython-webassembly-pyscript";
import { join } from "node:path";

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
