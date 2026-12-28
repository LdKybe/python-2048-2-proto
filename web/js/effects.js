// 合体の演出の強さ。

/**
 * 合体してできた数字が大きいほど、演出を派手にする。
 * @param {number} value 合体してできた数字
 * @returns {import("./types.js").Effect}
 */
export function effectFor(value) {
  const n = Math.log2(value);
  const shake = n - 8; // 512 (2 の 9 乗) から揺らす
  return {
    particles: 2 * n + 4,
    glowPx: 4 * n + 8,
    spreadPx: 8 * n + 30,
    durationMs: 40 * n + 400,
    shakePx: shake > 0 ? Math.min(2 * shake, 10) : 0,
    shakeMs: shake > 0 ? 20 * shake + 160 : 0,
  };
}
