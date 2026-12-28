// jsdom にないブラウザーの機能の代わり。すべての画面のテストで、ここにあるものだけを使う。

/** @typedef {{ frequency: number, seconds: number }} Tone 鳴らした音の高さと長さ */

/** @param {Tone[]} tones @param {{ resumed: number }} count */
function audioContextClass(tones, count) {
  return class {
    state = "suspended";
    currentTime = 0;
    destination = {};

    async resume() {
      count.resumed += 1;
      this.state = "running";
    }

    createGain() {
      const gain = { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {} };
      return { gain, connect: (/** @type {unknown} */ next) => next };
    }

    createOscillator() {
      const frequency = { value: 0 };
      let startedAt = 0;
      return {
        type: "sine",
        frequency,
        connect: (/** @type {unknown} */ next) => next,
        start(at = 0) {
          startedAt = at;
        },
        stop(at = 0) {
          tones.push({ frequency: frequency.value, seconds: at - startedAt });
        },
      };
    }
  };
}

/** @this {HTMLDialogElement} */
function showModal() {
  if (this.open) throw new DOMException("すでに開いています", "InvalidStateError");
  this.open = true;
}

/** @this {HTMLDialogElement} */
function close() {
  if (!this.open) return;
  this.open = false;
  this.dispatchEvent(new Event("close"));
}

/**
 * 代わりの機能を取り付ける。テストごとに呼ぶ。
 * @param {{ audio?: boolean }} [options] `audio` が偽なら、音の機能がないブラウザーにする
 */
export function installBrowser({ audio = true } = {}) {
  /** @type {Tone[]} */
  const tones = [];
  const audioCount = { resumed: 0 };
  const settings = { reducedMotion: false };
  const target = /** @type {any} */ (window);
  target.AudioContext = audio ? audioContextClass(tones, audioCount) : undefined;
  target.matchMedia = (/** @type {string} */ query) => ({
    matches: query === "(prefers-reduced-motion: reduce)" && settings.reducedMotion,
  });
  Object.assign(HTMLDialogElement.prototype, { showModal, close });
  return { tones, audioCount, settings };
}

/** 開いている確認の画面で Esc キーを押したときの、ブラウザーの動作。 @param {HTMLDialogElement} dialog */
export function pressEscape(dialog) {
  if (!dialog.open) return;
  if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
}
