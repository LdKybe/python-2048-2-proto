// 合体の演出の強さ。

/** @param {number} value 合体してできた数字 @returns {import("./types.js").Effect} */
export function effectFor(value) {
  void value;
  return { particles: -1, glowPx: -1, spreadPx: -1, durationMs: -1, shakePx: -1, shakeMs: -1 };
}
