// 合体の演出。強さの計算と、光、粒、揺れの表示。

/** @typedef {import("./types.js").Tile} Tile */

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

/** 合体したマスに出す、光と粒。粒は、すべての向きに均等に飛ばす。 @param {Tile} merge */
function createBurst({ cell, value }) {
  const { particles, glowPx, spreadPx, durationMs } = effectFor(value);
  const burst = document.createElement("div");
  burst.className = "burst";
  burst.dataset.value = String(value);
  burst.style.setProperty("--row", String(Math.floor(cell / 4)));
  burst.style.setProperty("--column", String(cell % 4));
  burst.style.setProperty("--glow", `${glowPx}px`);
  burst.style.setProperty("--duration", `${durationMs}ms`);
  for (let i = 0; i < particles; i += 1) {
    const angle = (2 * Math.PI * i) / particles;
    const particle = document.createElement("i");
    particle.className = "particle";
    particle.style.setProperty("--x", `${(Math.cos(angle) * spreadPx).toFixed(2)}px`);
    particle.style.setProperty("--y", `${(Math.sin(angle) * spreadPx).toFixed(2)}px`);
    burst.append(particle);
  }
  return burst;
}

/**
 * @param {HTMLElement} layer 光と粒を置く要素
 * @param {HTMLElement} screen 揺らす要素
 * @param {import("./types.js").Clock} clock
 */
export function createEffects(layer, screen, clock) {
  let shakeTimer = 0;

  /** 画面を 1 度揺らす。 @param {number} value */
  function shake(value) {
    const { shakePx, shakeMs } = effectFor(value);
    if (shakePx === 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    clock.clearTimeout(shakeTimer);
    screen.style.setProperty("--shake", `${shakePx}px`);
    screen.style.setProperty("--shake-time", `${shakeMs}ms`);
    screen.classList.remove("shaking");
    // 止まった状態を 1 度計算させる。させないと、アニメーションが最初からにならない
    void screen.offsetWidth;
    screen.classList.add("shaking");
    shakeTimer = clock.setTimeout(() => screen.classList.remove("shaking"), shakeMs);
  }

  return {
    /** 1 回の操作で合体したタイルの演出を出す。 @param {Tile[]} merges */
    play(merges) {
      for (const merge of merges) {
        const burst = createBurst(merge);
        layer.append(burst);
        clock.setTimeout(() => burst.remove(), effectFor(merge.value).durationMs);
      }
      shake(Math.max(0, ...merges.map(({ value }) => value)));
    },
  };
}
