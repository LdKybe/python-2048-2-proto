// MicroPython とルールを取得し、ルールの入口につなぐ。

/**
 * 実行環境とルールのプログラムを取得する。取得できなければ reject する。
 * @param {URL} base 配信物のフォルダー
 * @returns {Promise<import("./types.js").Parts>}
 */
export async function fetchParts(base) {
  const at = (/** @type {string} */ path) => new URL(path, base).href;
  const [{ loadMicroPython }, response] = await Promise.all([
    import(/* @vite-ignore */ at("runtime/micropython.mjs")),
    fetch(at("rules/dopa2048_rules.py")),
  ]);
  if (!response.ok) throw new Error(`${response.url}: ${response.status}`);
  const [interpreter, source] = await Promise.all([
    loadMicroPython({ url: at("runtime/micropython.wasm") }),
    response.text(),
  ]);
  return { interpreter, source };
}

/**
 * ルールのプログラムを実行し、その入口を返す。通信はしない。
 * @param {import("./types.js").Parts} parts
 * @returns {import("./types.js").RuleHandler}
 */
export function connectRules({ interpreter, source }) {
  interpreter.runPython(source);
  return interpreter.globals.get("handle");
}
