// ベストスコアと効果音の設定を、端末のブラウザーに保存し、読み出す。
// 保存する形は、次の版のゲームでも読む。項目は足してよいが、今ある項目の意味と型は変えない。

/** @typedef {import("./types.js").Store} Store */
/** @typedef {import("./types.js").Settings} Settings */

const KEY = "dopa2048";
const VERSION = 1;

/** 保存されている項目。読めなければ空にする。 @param {Store} storage @returns {Record<string, unknown>} */
function readRecord(storage) {
  try {
    const record = JSON.parse(storage.getItem(KEY) ?? "{}");
    return record instanceof Object && !Array.isArray(record) ? record : {};
  } catch {
    return {};
  }
}

/** 0 以上の整数ならその値、違えば `other` を返す。 @param {unknown} value @param {number} other */
function naturalOr(value, other) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : other;
}

/** 今ある項目のうち、ないものと型の違うものだけを、既定値にする。 @param {Record<string, unknown>} record @returns {Settings} */
function toSettings({ best, sound }) {
  return { best: naturalOr(best, 0), sound: typeof sound === "boolean" ? sound : true };
}

/**
 * 保存されている値を読み直し、変える項目だけを書き換える。ほかのタブが保存した値と、
 * この版で定義していない項目を消さないためである。保存できなければ、何もしない。
 * @param {Store} storage
 * @param {(saved: Settings) => Partial<Settings>} change
 */
function update(storage, change) {
  const record = readRecord(storage);
  const saved = toSettings(record);
  const version = naturalOr(record.version, VERSION);
  try {
    storage.setItem(KEY, JSON.stringify({ ...record, version, ...saved, ...change(saved) }));
  } catch {
    // 保存できないブラウザーでも、ゲームは続ける
  }
}

/** @param {Store} storage */
export function readSettings(storage) {
  return toSettings(readRecord(storage));
}

/** ベストスコアを保存する。保存されている値のほうが高ければ、下げない。 @param {Store} storage @param {number} best */
export function saveBest(storage, best) {
  update(storage, (saved) => ({ best: Math.max(saved.best, best) }));
}

/** 効果音の設定を保存する。 @param {Store} storage @param {boolean} sound */
export function saveSound(storage, sound) {
  update(storage, () => ({ sound }));
}
