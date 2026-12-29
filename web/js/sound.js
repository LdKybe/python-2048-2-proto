// 合体の効果音。音声ファイルは使わず、その場で作る。

const SECONDS = 0.12;

/** @param {AudioContext} context @param {number} value */
function playTone(context, value) {
  const now = context.currentTime;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = "triangle";
  oscillator.frequency.value = 220 * 2 ** (Math.log2(value) / 6);
  gain.gain.setValueAtTime(0.25, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + SECONDS);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(now);
  oscillator.stop(now + SECONDS);
}

/**
 * 音を出せないブラウザーでは、何も鳴らさずに続ける。
 * @param {HTMLElement} area 操作を受け取る場所
 */
export function createSound(area) {
  /** @type {AudioContext | null} */
  let context = null;

  // ブラウザーは、ユーザーの操作があるまで音を止めている。iPhone の Safari では、指を離す操作が要ることがある
  function wake() {
    try {
      context ??= new AudioContext();
      if (context.state !== "running") context.resume().catch(() => {});
    } catch {
      // AudioContext がない
    }
  }
  for (const type of ["pointerdown", "pointerup", "keydown"]) {
    // 操作を動きに変える処理よりも先に、音の準備をする
    area.addEventListener(type, wake, { capture: true });
  }

  return {
    /** 1 つの音を鳴らす。 @param {number} value 合体してできた数字。大きいほど高い音にする */
    play(value) {
      if (!context) return;
      try {
        playTone(context, value);
      } catch {
        // 音を出せなくても、ゲームは続ける
      }
    },
  };
}
