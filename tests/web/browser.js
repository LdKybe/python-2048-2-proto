// jsdom にないブラウザーの機能の代わり。すべての画面のテストで、ここにあるものだけを使う。

/** @typedef {{ frequency: number, seconds: number }} Tone 鳴らした音の高さと長さ */

/** @typedef {{ state: string, resumed: number }} Context 作られた `AudioContext` の状態と、再開した回数 */

/** @param {Tone[]} tones @param {Context[]} contexts @param {boolean} refused */
function audioContextClass(tones, contexts, refused) {
  return class {
    state = "suspended";
    resumed = 0;
    currentTime = 5;
    destination = {};

    constructor() {
      contexts.push(this);
    }

    async resume() {
      if (refused) throw new DOMException("再開できません", "NotAllowedError");
      this.resumed += 1;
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
 * @param {{ audio?: "ready" | "missing" | "refused" }} [options]
 *   `missing` は音の機能がないブラウザー、`refused` は音の再開を断るブラウザー
 */
export function installBrowser({ audio = "ready" } = {}) {
  /** @type {Tone[]} */
  const tones = [];
  /** @type {Context[]} */
  const contexts = [];
  const settings = { reducedMotion: false };
  const target = /** @type {any} */ (window);
  target.AudioContext =
    audio === "missing" ? undefined : audioContextClass(tones, contexts, audio === "refused");
  target.matchMedia = (/** @type {string} */ query) => ({
    matches: query === "(prefers-reduced-motion: reduce)" && settings.reducedMotion,
  });
  Object.assign(HTMLDialogElement.prototype, { showModal, close });
  return { tones, contexts, settings };
}

/** 開いている確認の画面で Esc キーを押したときの、ブラウザーの動作。 @param {HTMLDialogElement} dialog */
export function pressEscape(dialog) {
  if (!dialog.open) return;
  if (dialog.dispatchEvent(new Event("cancel", { cancelable: true }))) dialog.close();
}
