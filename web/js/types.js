// 複数のファイルで使う型の定義。実行される処理はない。

/** 乱数。`cell` は 0 以上 720720 未満、`value` は 0 以上 10 未満の整数。 @typedef {{ cell: number, value: number }} Draw */

/** 盤は、上の行から順に、各行は左から順に並べた 16 マス。空いているマスは 0。 @typedef {{ board: number[], score: number, best: number }} State */

/** @typedef {"left" | "right" | "up" | "down"} Direction */

/** 操作の前の各タイルの行き先。 @typedef {{ from: number, to: number, merged: boolean }} Motion */

/** あるマスのタイル。 @typedef {{ cell: number, value: number }} Tile */

/**
 * ルールの計算の結果。
 * @typedef {object} Result
 * @property {State} state
 * @property {boolean} over ゲームが終わっているか
 * @property {boolean} changed 盤が変わったか
 * @property {boolean} made2048 合体で 2048 ができたか
 * @property {Motion[]} motions
 * @property {Tile[]} merges 合体してできたタイル
 * @property {Tile[]} spawned 新しく置いたタイル
 */

/** ルールの入口。JSON の文字列を受け取り、JSON の文字列を返す。 @typedef {(request: string) => string} RuleHandler */

/** @typedef {{ runPython(code: string): unknown, globals: { get(name: string): any } }} MicroPython */

/** 実行環境と、ルールのプログラム。 @typedef {{ interpreter: MicroPython, source: string }} Parts */

/** @typedef {{ setTimeout(run: () => void, ms: number): number, clearTimeout(id: number): void }} Clock */

/** @typedef {Pick<Storage, "getItem" | "setItem">} Store */

/** @typedef {{ best: number, sound: boolean }} Settings */

/**
 * @typedef {object} AppDeps
 * @property {() => Promise<Parts>} fetchParts
 * @property {Store} storage
 * @property {Clock} clock
 * @property {() => number} random 0 以上 1 未満
 */

/**
 * @typedef {object} GameProps
 * @property {RuleHandler} handle
 * @property {Result} first 最初に表示する結果
 * @property {Settings} settings
 * @property {Store} storage
 * @property {Clock} clock
 * @property {() => number} random 0 以上 1 未満
 */

/**
 * 合体の演出の強さ。
 * @typedef {object} Effect
 * @property {number} particles 粒の数
 * @property {number} glowPx 光の広がり
 * @property {number} spreadPx 粒が飛ぶ距離
 * @property {number} durationMs 長さ
 * @property {number} shakePx 揺れの幅
 * @property {number} shakeMs 揺れの長さ
 */

export {};
