// ルールの呼び出し。JSON との変換を受け持つ。

/** @typedef {import("./types.js").Result} Result */

/**
 * @param {import("./types.js").RuleHandler} handle
 * @param {number} best
 * @returns {Result}
 */
export function newGame(handle, best) {
  const draw = { cell: 0, value: 0 };
  return JSON.parse(handle(JSON.stringify({ op: "new", best, draws: [draw, draw] })));
}
