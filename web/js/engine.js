// ルールの呼び出し。乱数の作成と、JSON との変換を受け持つ。

/** @typedef {import("./types.js").RuleHandler} RuleHandler */
/** @typedef {import("./types.js").Result} Result */

/** 新しいタイルを決める乱数。 @param {() => number} random @returns {import("./types.js").Draw} */
function draw(random) {
  return { cell: Math.floor(random() * 720720), value: Math.floor(random() * 10) };
}

/**
 * 新しいゲームを始める。
 * @param {RuleHandler} handle
 * @param {() => number} random
 * @param {number} best
 * @returns {Result}
 */
export function newGame(handle, random, best) {
  const draws = [draw(random), draw(random)];
  return JSON.parse(handle(JSON.stringify({ op: "new", best, draws })));
}

/**
 * タイルを動かす。
 * @param {RuleHandler} handle
 * @param {() => number} random
 * @param {import("./types.js").State} state
 * @param {import("./types.js").Direction} dir
 * @returns {Result}
 */
export function move(handle, random, state, dir) {
  return JSON.parse(handle(JSON.stringify({ op: "move", state, dir, draw: draw(random) })));
}
