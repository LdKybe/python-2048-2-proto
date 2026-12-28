// jsdom にないブラウザーの機能の代わり。すべての画面のテストで、ここにあるものだけを使う。

/** @typedef {{ from: number, to: number, seconds: number }} Fade 音の大きさの、始まりと終わりと、変わる時間 */

/** @typedef {{ wave: string, frequency: number, seconds: number, fade: Fade }} Tone 出口までつながって、鳴った音 */

/** @typedef {"ready" | "missing" | "refused" | "broken"} Audio */

/** @typedef {{ state: string, resumed: number }} Context 作られた `AudioContext` の状態と、再開した回数 */

/** 音の部品。`next` は、つないだ先の部品。 @param {object} parts @returns {any} */
function createNode(parts) {
  return {
    ...parts,
    next: null,
    /** @param {unknown} next */
    connect(next) {
      this.next = next;
      return next;
    },
  };
}

/** @param {Tone[]} tones @param {Context[]} contexts @param {Audio} audio */
function audioContextClass(tones, contexts, audio) {
  const destination = createNode({});
  return class {
    state = "suspended";
    resumed = 0;
    currentTime = 5;
    destination = destination;

    constructor() {
      contexts.push(this);
    }

    async resume() {
      if (audio === "refused") throw new DOMException("再開できません", "NotAllowedError");
      this.resumed += 1;
      this.state = "running";
    }

    createGain() {
      const fade = { from: 1, to: 1, seconds: 0 };
      let setAt = 0;
      const gain = {
        setValueAtTime(/** @type {number} */ value, /** @type {number} */ at) {
          fade.from = value;
          setAt = at;
        },
        exponentialRampToValueAtTime(/** @type {number} */ value, /** @type {number} */ at) {
          fade.to = value;
          fade.seconds = at - setAt;
        },
      };
      return createNode({ gain, fade });
    }

    createOscillator() {
      if (audio === "broken") throw new DOMException("音を作れません", "InvalidStateError");
      const frequency = { value: 0 };
      let startedAt = 0;
      const oscillator = createNode({
        type: "sine",
        frequency,
        start(at = 0) {
          startedAt = at;
        },
        stop(at = 0) {
          const gain = oscillator.next;
          if (gain?.next !== destination) return;
          tones.push({
            wave: oscillator.type,
            frequency: frequency.value,
            seconds: at - startedAt,
            fade: gain.fade,
          });
        },
      });
      return oscillator;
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
 * @param {{ audio?: Audio }} [options]
 *   `missing` は音の機能がないブラウザー、`refused` は音の再開を断るブラウザー、
 *   `broken` は音を作るところで失敗するブラウザー
 */
export function installBrowser({ audio = "ready" } = {}) {
  /** @type {Tone[]} */
  const tones = [];
  /** @type {Context[]} */
  const contexts = [];
  const settings = { reducedMotion: false };
  const target = /** @type {any} */ (window);
  target.AudioContext =
    audio === "missing" ? undefined : audioContextClass(tones, contexts, audio);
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
