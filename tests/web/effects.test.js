// 合体の演出の強さ (effectFor) のテスト。
import { describe, expect, test } from "vitest";
import { effectFor } from "../../web/js/effects.js";

/** 合体してできる数字。4 から 131072 まで */
const VALUES = Array.from({ length: 16 }, (_, i) => 2 ** (i + 2));

describe("W-11 合体の演出の強さ", () => {
  test.each([
    [4, { particles: 8, glowPx: 16, spreadPx: 46, durationMs: 480, shakePx: 0, shakeMs: 0 }],
    [512, { particles: 22, glowPx: 44, spreadPx: 102, durationMs: 760, shakePx: 2, shakeMs: 180 }],
    [2048, { particles: 26, glowPx: 52, spreadPx: 118, durationMs: 840, shakePx: 6, shakeMs: 220 }],
  ])("%i の強さは、設計の表と同じになる", (value, expected) => {
    expect(effectFor(value)).toEqual(expected);
  });

  test.each(/** @type {const} */ (["particles", "glowPx", "spreadPx", "durationMs"]))(
    "%s は、数字が大きいほど大きい",
    (name) => {
      const strengths = VALUES.map((value) => effectFor(value)[name]);
      expect(strengths).toEqual([...new Set(strengths)].sort((a, b) => a - b));
    },
  );

  test("揺れは 512 から始まり、幅は 10 px で止まる", () => {
    expect(VALUES.map((value) => effectFor(value).shakePx)).toEqual([
      0, 0, 0, 0, 0, 0, 0, 2, 4, 6, 8, 10, 10, 10, 10, 10,
    ]);
    expect(VALUES.map((value) => effectFor(value).shakeMs)).toEqual([
      0, 0, 0, 0, 0, 0, 0, 180, 200, 220, 240, 260, 280, 300, 320, 340,
    ]);
  });
});
