# dopa2048

## Overview
dopa2048 は、ブラウザーで URL を開くだけで遊べる 2048 である。PC では矢印キー、WASD キー、マウスのドラッグ、スマートフォンではスワイプでタイルを動かす。ログインやインストールは要らない。

ルールは Python で書き、ブラウザーの中の MicroPython で実行する。MicroPython は、小さな Python の実行環境である。画面、操作の受け取り、演出、効果音、保存は JavaScript で作る。サーバーのプログラムはなく、組み立てたファイルを GitHub Pages で配信する設計である。

要件の「ゲームの途中」は、ゲームを始めてから、そのゲームが終わるまで、または最初からやり直すまでの間を指す。

## Boundary

### Owns
- ゲームのルール: 盤、移動、合体、新しいタイル、スコア、終了の判定
- 画面と操作: 表示、演出、効果音、入力の受け取り、案内と確認の画面
- 端末に保存するデータの形: ベストスコアと効果音の設定
- 配信するファイルの組み立てと、GitHub Pages へ公開する設定ファイル

### Does Not Own
- 続きから遊ぶ機能、1 手戻す機能、振動、結果の共有、通信なしのプレイ、盤の大きさの選択、独自のルール、ログイン、端末をまたいだベストスコアの共有、日本語以外の表示
- GitHub のリポジトリの設定。GitHub Pages を有効にする操作は、権限を持つ人が行う。
- MicroPython 本体の改造
- 記録を預かるサーバーと、利用者の管理
- 最新版の Chrome、Edge、Safari、Firefox 以外での動作の保証
- 「画面の大きさ」に書いた最小の画面より小さい画面での、読みやすさの保証

## Structure

### 部品のつながり

```mermaid
graph TB
    Html[index.html] --> Main[main.js]
    Main --> App[app.js]
    Main --> Runtime[runtime.js]
    App --> Runtime
    App --> Storage[storage.js]
    App --> Engine[engine.js]
    App --> Screen[game-screen.js]
    Screen --> Engine
    Screen --> Board[board-view.js]
    Screen --> Effects[effects.js]
    Screen --> Sound[sound.js]
    Screen --> Input[input.js]
    Screen --> Dialogs[dialogs.js]
    Screen --> Storage
    Runtime --> Mpy[MicroPython]
    Engine --> Rules[dopa2048_rules.py]
    Mpy --> Rules
```

- 矢印の元のファイルが、矢印の先のファイルを読み込む。逆向きには読み込まない。型の定義 `types.js` は、どのファイルからも使ってよい。`board-view.js`、`effects.js`、`sound.js`、`input.js`、`dialogs.js` は、互いに読み込まない。
- Python のルールは、入力から結果を返す関数だけで、状態を中に持たない。今の状態は `game-screen.js` が 1 つだけ持つ。`rules/` のプログラムは、画面、保存、ブラウザーの機能に依存しない。
- 配信物が使う外部のものは、`@micropython/micropython-webassembly-pyscript` 1.29.0-6 の 2 ファイルだけである。

| 場所 | 内容 |
|---|---|
| `rules/dopa2048_rules.py` | ルール。入口は `handle` だけ。CPython と MicroPython の両方で動く |
| `web/index.html`、`web/style.css` | 画面の枠、読み込みを見張るスクリプト、色と配置 |
| `web/js/` | 画面の部品。`startApp` (`app.js`) が読み込みから開始まで、`mountGame` (`game-screen.js`) が遊ぶ画面を受け持つ |
| `scripts/build_site.py` | 配信物 `dist/` を組み立てる |
| `.github/workflows/pages.yml` | 既定のブランチに変更が入ったときと、手動で実行したときに、`boundary` の印のないテスト、組み立て、公開を順に行う。テストが失敗したら公開しない |
| `lean/Models/dopa2048/` | ルールのモデルと証明 |
| `tests/python/`、`tests/web/`、`tests/browser/` | Python のテストとモデルとの比較、jsdom の画面のテスト、Playwright のテスト |

開発の準備とコマンドは `README.md` にある。

### 画面の切り替え
- `<html>` の `data-phase` が、`loading`、`playing`、`failed` のどれかになる。`failed` に変えるのは、`loading` のときだけである。
- 遊ぶ画面では、確認の画面を開いている間と、ゲームの終了後は、タイルを動かす操作を無視する。
- タイルは 120 ミリ秒で動く。途中で次の操作が来たら、前の移動の終わりの処理をすぐに 1 回だけ行ってから、次の操作を始める。
- 達成の表示は 2 秒間で、その間も操作できる。途中でもう一度 2048 ができたら、2 秒を数え直し、アニメーションも最初からやり直す。

### ルールの入口
`handle(request: str) -> str` は、JSON の文字列を 1 つ受け取り、JSON の文字列を 1 つ返す。型を TypeScript の書き方で示す。盤の 16 マスは、上の行から順に、各行は左から順に 0 から 15 の番号で表す。空いているマスは 0 とする。

```typescript
type Draw = { cell: number; value: number };          // cell: 0..720719, value: 0..9
type State = { board: number[]; score: number; best: number };
type Request =
  | { op: "new"; best: number; draws: [Draw, Draw] }
  | { op: "move"; state: State; dir: "left" | "right" | "up" | "down"; draw: Draw };
type Result = {
  state: State;
  over: boolean;                                       // ゲームが終わっているか
  changed: boolean;                                    // 盤が変わったか。new では常に true
  made2048: boolean;                                   // 合体で 2048 ができたか
  motions: { from: number; to: number; merged: boolean }[];  // 操作前の各タイルの行き先
  merges: { cell: number; value: number }[];           // 合体してできたタイル
  spawned: { cell: number; value: number }[];          // 新しく置いたタイル
};
```

- Preconditions: `board` は 16 個の 0 以上の整数、`score`、`best` は 0 以上の整数、乱数は型の注記の範囲とする。違うときは `ValueError` を起こす。
- Postconditions:
  - `new` は、タイルを 2 枚置き、`score` を 0、`best` を渡された値にする。`spawned` は 2 件、`motions` と `merges` は空にする。
  - `move` で盤が変わるときは、`motions` に操作前の全タイルを 1 件ずつ入れる。動かなかったタイルは `from` と `to` が同じになる。`merged` は、合体した 2 枚の両方で真にする。
  - `merges` は、左右に動かすときは上の行から順に、上下に動かすときは左の列から順に並べる。同じ行や列の中では、動かす先の端に近い順に並べる。Lean のモデルと同じ順である。
  - `move` で盤が変わらないときは、`state` を渡されたまま返し、`changed` を偽、`motions`、`merges`、`spawned` を空にする。`over` は、その盤の判定を返す。
- Invariants: `best` は `score` 以上になる。渡された入力は書き換えない。

### 端末に保存するデータ
端末に保存するデータは 1 件だけである。キーは `dopa2048`、値は JSON の文字列とする。

| Field | Type | Meaning | Default |
|---|---|---|---|
| `version` | 整数 | データ形式のバージョン。今は 1 | 1 |
| `best` | 0 以上の整数 | ベストスコア | 0 |
| `sound` | 真偽値 | 効果音がオンか | true |

- 読むときは、項目ごとに調べる。ない項目や、型の違う項目だけを、既定値にする。JSON として読めなければ、すべて既定値にする。
- 書くときは、保存されている値をもう一度読んでから、変える項目だけを書き換える。この版で定義していない項目は、そのまま残す。
- `best` は、保存されている値と新しい値の大きいほうを書く。2 つのタブで遊んでも、低いスコアで上書きしない。
- 次の版で形を変えるときは、項目を足す。今ある項目の意味と型は変えない。

### 画面の大きさ
- 読みやすさを保証する最小の画面は、次の 3 つとする。どれか 1 つと比べて、幅も高さも同じかそれより大きい画面では、7 桁のスコアでも、ページをスクロールせずに全体が見え、すべての数字が 16 px 以上でタイルの中に収まる。
  - 幅 320 px、高さ 400 px
  - 幅 480 px、高さ 320 px
  - 幅 568 px、高さ 232 px。小型の iPhone を横向きにして、Safari で開いたときに近い
- この保証は、フォントの Inter で測って確かめた。数字の幅は端末のフォントによって変わり、最小の画面では余裕が 1 px もない。スマートフォンのフォントでの見え方は、公開したあとに実機で確かめる。
- 最小の画面より小さい画面でも、操作は受け付ける。ただし、数字が 16 px より小さくなることや、数字がタイルからはみ出すこと、画面の一部が見えなくなることがある。
- 盤の配置とタイルの色は `web/style.css` にある。文字と背景の明るさの比は 4.5 以上にする。

### 合体の演出
合体してできた数字を 2 の `n` 乗とすると、演出の強さは次のとおりとする。

| 項目 | 値 | 4 | 512 | 2048 |
|---|---|---|---|---|
| `particles`（粒の数） | 2n + 4 | 8 | 22 | 26 |
| `glowPx`（光の広がり） | 4n + 8 | 16 | 44 | 52 |
| `spreadPx`（粒が飛ぶ距離） | 8n + 30 | 46 | 102 | 118 |
| `durationMs`（長さ） | 40n + 400 | 480 | 760 | 840 |
| `shakePx`（揺れの幅） | n が 8 以下なら 0。9 以上なら 2(n − 8)。ただし、値の上限は 10 | 0 | 2 | 6 |
| `shakeMs`（揺れの長さ） | n が 8 以下なら 0。9 以上なら 20(n − 8) + 160 | 0 | 180 | 220 |

- 光と粒は、合体したタイルごとに出す。揺れは 1 回の操作で 1 度だけとし、最も大きい数字の値を使う。
- 「動きを減らす」設定は、操作のたびに `matchMedia("(prefers-reduced-motion: reduce)")` で調べる。有効なら揺らさない。
- 演出が終わったら、時計 (`Clock`) を使って要素を消す。
- 前の揺れの途中で次の揺れを始めるときは、前の揺れをやめ、次の揺れを最初から `shakeMs` の長さだけ動かす。
- CSS のアニメーションは、クラスや文字を外してすぐに付け直すだけでは、最初からやり直しにならない。前のアニメーションが続くので、やり直す処理を入れる。`dialogs.js` の達成の表示も同じである。

### 失敗したときの動作

| Situation | Response |
|---|---|
| MicroPython かルールを取得できない、途中で切れた | `startApp` が `failed` にし、失敗の案内と「もう一度読み込む」ボタンを出す |
| 開始の途中でエラーが起きた（`connectRules`、最初の `new`、`mountGame`） | `startApp` が `failed` にし、同じ案内を出す |
| `main.js` か、それが読み込むファイルを取得できない、実行中にエラーが起きた | `index.html` のスクリプトが `failed` にし、同じ案内を出す |
| 応答が返らず、60 秒たっても始まらない | `index.html` のスクリプトが `failed` にし、同じ案内を出す |
| 端末に保存できない、読めない | ゲームは続ける。ベストスコアは、そのページを開いている間だけ残る |
| 音を出せない | 音を出さずに続ける |
| 遊んでいる途中で、ルールがエラーを返した | 盤を変えず、`console.error` に出す |

### 確かめ方
- ルールは、Lean のモデルと同じ入力で比べる。CPython と MicroPython の両方で行う。Lean か Node.js がなければ、テストは失敗する。
- 画面のテストは、jsdom の上で、本物の MicroPython とルールを使う。見た目、アニメーション、通信の失敗、開き直したあとの保存は、Chromium で確かめる。
- `main.js`、`index.html` のスクリプト、`runtime.js` の `fetchParts` は、本物のブラウザーか通信が要るので、カバレッジとミューテーションでは測れない。`tests/browser/game.spec.js` が動かす。
- 公開した URL と実機でしか確かめられない項目と、その結果は、`.kiro/specs/dopa2048/tasks.md` の `## Release` にある。

## Decisions

### ルールは MicroPython で動かす (R-1.2, R-1.3, R-1.6)
_From: dopa2048_
- **Decision**: ブラウザーの中の Python に MicroPython を使う。brief で候補に挙げた Pyodide は使わない。
- **Why**: 読み込む量は、圧縮した状態で約 0.23 MB で、Pyodide の約 6.3 MB より小さい。スマートフォンに近い条件（処理速度を 4 分の 1、通信を 9 Mbps に制限した Chromium）で測ると、使えるようになるまでの時間は MicroPython が 0.6 秒、Pyodide が 13.3 秒だった。このゲームの計算には、標準機能の一部しか要らない。「ゲームの計算をする Python は、ブラウザーの中で動かす」という決定 (Q-01) は変わらない。

### MicroPython のファイルを、ゲームと同じ場所から配信する (R-1.1, R-1.4)
_From: dopa2048_
- **Decision**: npm で取得した 2 つのファイルを、組み立てのときに配信物へコピーする。外部の配信サービス (CDN) は使わない。
- **Why**: 外部のサービスが止まっても遊べる。外部と通信できない環境でもテストできる。

### Python のルールは状態を持たない (R-2.1, R-2.5〜R-2.11, R-3.2, R-3.3, R-4.3, R-4.4)
_From: dopa2048_
- **Decision**: Python の入口は `handle(request: str) -> str` の 1 つだけにする。状態と乱数は、呼び出すたびに JSON で渡す。
- **Why**: Lean のモデルと同じ入力で比べられる。乱数も入力なので、テストの結果が毎回同じになる。文字列だけを渡すので、JavaScript と Python の間で参照が残らず、長く遊んでもメモリーが増えにくい。

### 均等な確率は、0 から 720719 までの整数で作る (R-2.9, R-2.10)
_From: dopa2048_
- **Decision**: 新しいタイルのマスは、`cell` を空いているマスの数で割った余りで選ぶ。`cell` は 0 以上 720720 未満の整数とする。数字は、0 以上 10 未満の整数 `value` が 0 なら 4、それ以外なら 2 にする。
- **Why**: 720720 は 1 から 16 までのどの数でも割り切れるので、空いているマスがいくつでも、選ばれる確率が等しくなる。これは Lean で証明した。

### 端末に保存するデータは、1 つのキーに JSON で置く (R-3.4, R-3.5, R-6.3, R-6.5, R-6.6)
_From: dopa2048_
- **Decision**: localStorage のキー `dopa2048` に `{"version":1,"best":<整数>,"sound":<真偽値>}` を保存する。この形は、次の版のゲームでも読める必要があるので、後から変えにくい。
- **Why**: 項目を足しても、前の版のデータをそのまま読める。GitHub Pages では、同じ持ち主のほかのサイトと保存場所を共有するので、キーにゲームの名前を付ける。

### 失敗の画面は、JavaScript のファイルを読み込めなくても出せるようにする (R-1.3, R-1.4, R-1.5)
_From: dopa2048_
- **Decision**: 読み込み中の画面と失敗の画面は、`index.html` に最初から書いておく。どの画面を見せるかは、`<html>` の `data-phase` 属性で切り替える。`index.html` の先頭に直接書いた小さなスクリプトが、読み込みを見張る。`loading` のまま 60 秒たつか、ファイルの取得の失敗やプログラムのエラーが起きると、`failed` にする。`style.css` は、組み立てのときに `index.html` の中へ入れる。「もう一度読み込む」は、ページ全体を読み込み直す。
- **Why**: JavaScript のファイルを取得できないときも、応答が返らないまま止まったときも、案内を出せる。見た目の指定も `index.html` に入っているので、CSS だけが届かないことはない。一度失敗したモジュールは、同じページの中では再び取得されないブラウザーがあるので、ページ全体を読み込み直すのが確実である。

### 画面を揺らすのは 512 からにする (R-5.5, R-5.6)
_From: dopa2048_
- **Decision**: 合体してできた数字が 512 以上のとき、画面を揺らす。
- **Why**: 512 は、2048 に近づいたと感じられる最初の大きな数字で、1 回のゲームで何度も続けて作るものではない。64 や 128 から揺らすと、揺れが続いて数字を読みにくい。

### 高さの低い画面では、盤を横長にする (R-1.2, R-5.3)
_From: dopa2048_
- **Decision**: 盤を置ける高さが 296 px より短い画面では、盤の幅を 296 px に保ち、高さだけを縮める。マスとタイルも横長になる。
- **Why**: 6 桁の「131072」を 16 px で表示するには、盤の幅が約 296 px 要る。スマートフォンを横向きにすると、ページを表示できる高さが 232 px ほどになることがあり、正方形の盤では数字が入らない。横の幅には余裕があるので、盤を横長にすれば、数字を小さくせずに全体を見せられる。

### 演出は HTML の要素と CSS で作る (R-5.4)
_From: dopa2048_
- **Decision**: 光と粒は、盤に重ねた要素を CSS のアニメーションで動かす。終わった要素は消す。
- **Why**: 1 回の操作で出る粒は最大でも 300 個ほどで、短い時間で消える。粒の数を、画面の部品のテストで確かめられる。

### 配信物は、内容ごとに名前の違うフォルダーに入れる (R-1.1, R-1.4)
_From: dopa2048_
- **Decision**: JavaScript、Python、MicroPython のファイルを `app-<内容から計算した 12 文字>/` に入れる。
- **Why**: 新しい版を公開した直後に、ブラウザーに残った古いファイルと新しいファイルが混ざって動かなくなることを防ぐ。

## Lean Model

モデルは `lean/Models/dopa2048/` にある。15 件の条件をすべて証明し、プラグインの Lean の検査に合格した。証明のない条件はない。

| Condition | Meaning | Criteria |
|---|---|---|
| `shift_keeps_total` | 動かして合体させても、盤の数字の合計は変わらない。 | R-2.5, R-2.6 |
| `shift_packs` | タイルは、動かす先の端まで隙間なく詰まる。 | R-2.5 |
| `slide_merges_once_from_edge` | タイルは並び順を変えず、隣り合う同じ数字のタイルだけが、端に近い組から、1 回の操作で 1 度だけ合体する。 | R-2.5, R-2.6, R-2.7, R-2.8 |
| `score_matches_board` | 1 回の操作で入るスコアは、盤の変化と正確に一致する。取りこぼしも、二重の加算もない。 | R-3.3 |
| `moved_leaves_room` | 盤が変わった操作のあとには、新しいタイルを置けるマスが必ずある。 | R-2.9 |
| `step_adds_one_tile` | 盤が変わった操作では、空いていた 1 マスに 2 か 4 が 1 枚増え、ほかのマスはそのまま残る。 | R-2.9, R-2.10 |
| `step_refuses_or_grows` | 何も動かない操作では、盤もスコアも変わらない。盤が変わる操作では、盤の数字の合計が必ず 2 か 4 増える。 | R-2.9, R-2.11 |
| `over_iff_stuck` | ゲームが終わるのは、上下左右のどの向きにも動かせなくなったときで、それ以外では終わらない。 | R-4.3 |
| `over_is_final` | ゲームが終わったあとは、どの操作をしても、盤もスコアも変わらない。 | R-4.4 |
| `new_game_starts_right` | 新しいゲームは、2 か 4 のタイルがちょうど 2 枚で、スコアは 0。ベストスコアは残り、必ず次の操作ができる。 | R-2.1, R-3.2 |
| `play_stays_valid` | どれだけ遊んでも、タイルの数字は 2、4、8、16 と続く数だけになり、スコアがベストスコアを上回ったまま残ることはない。 | R-2.6, R-3.4 |
| `best_is_highest` | ベストスコアは、これまでのベストスコアと、今のスコアの大きいほうになり、下がらない。 | R-3.4 |
| `cells_are_equally_likely` | 空いているマスは、どれも同じ確率で選ばれる。 | R-2.9 |
| `four_is_one_in_ten` | 新しいタイルは、10 回に 1 回の割合で 4、それ以外は 2 になる。 | R-2.10 |
| `new_2048_is_noticed` | 2048 のタイルの枚数は、「2048 ができた」と判定した操作でだけ増える。 | R-4.1 |

`Statements.lean` の内容は次のとおりである。

```lean
import Models.dopa2048.Defs

/-!
# dopa2048 のルールが守る条件
-/

namespace Dopa2048

/-- 盤にあるタイルの枚数。 -/
def tileCount (b : Board) : Nat := (tiles b.cells).length

/-- 盤にあるすべての数字の合計。 -/
def total (b : Board) : Nat := b.cells.sum

/-- 2、4、8、16 と続く、2 倍を繰り返した数。 -/
def IsTile (v : Nat) : Prop := ∃ k, v = 2 ^ (k + 1)

/-- 数字 `2 ^ k` のタイルを、2 のタイルだけを合体させて作ったときに入るスコア。 -/
def worth (v : Nat) : Nat := (Nat.log2 v - 1) * v

/-- 並んだタイルの分け方。1 枚のままか、同じ数字の 2 枚組に分ける。 -/
def GoodGroups : List (List Nat) → Prop
  | [] => True
  | [x] :: rest => (∀ g ∈ rest.head?, g.head? ≠ some x) ∧ GoodGroups rest
  | [x, y] :: rest => x = y ∧ GoodGroups rest
  | _ :: _ => False

-- 動かして合体させても、盤の数字の合計は変わらない。
-- 読み方: どの向き、どの盤でも、動かしたあとの合計は、動かす前の合計と等しい。
def shift_keeps_total : Prop := ∀ dir b, total (shift dir b) = total b

-- タイルは、動かす先の端まで隙間なく詰まる。
-- 読み方: 動かす先の端から順に並べた各列で、空いているマス (0) よりも端から遠いマスは、どれも空いている。
def shift_packs : Prop :=
  ∀ dir b, ∀ l ∈ (Board.orient dir (shift dir b)).rows,
    (l.a = 0 → l.b = 0) ∧ (l.b = 0 → l.c = 0) ∧ (l.c = 0 → l.d = 0)

-- タイルは並び順を変えず、隣り合う同じ数字のタイルだけが、端に近い組から、1 回の操作で 1 度だけ合体する。
-- 読み方: 1 列のタイルを端から順に「1 枚のまま」か「同じ数字の 2 枚組」に分けると、組ごとの合計が結果になる。
-- 1 枚のまま残ったタイルの次に、同じ数字で始まる組は来ない。つまり、端に近い組み合わせを飛ばしていない。
def slide_merges_once_from_edge : Prop :=
  ∀ l : Line, ∃ groups : List (List Nat),
    groups.flatten = tiles l.toList ∧ GoodGroups groups ∧
    tiles (slide l).toList = groups.map List.sum

-- 1 回の操作で入るスコアは、盤の変化と正確に一致する。取りこぼしも、二重の加算もない。
-- 読み方: 各タイルについて、2 のタイルだけを合体させて作ったときのスコアを求め、盤全体で合計する。動かす前のこのスコアの合計に、合体してできた数字の合計を足すと、動かしたあとのスコアの合計になる。
def score_matches_board : Prop :=
  ∀ dir b, (∀ v ∈ tiles b.cells, IsTile v) →
    ((tiles (shift dir b).cells).map worth).sum =
      ((tiles b.cells).map worth).sum + (shiftMerged dir b).sum

-- 盤が変わった操作のあとには、新しいタイルを置けるマスが必ずある。
-- 読み方: 動かした結果が元の盤と違えば、空いているマスの一覧は空ではない。
def moved_leaves_room : Prop := ∀ dir b, shift dir b ≠ b → emptyCells (shift dir b) ≠ []

-- 盤が変わった操作では、空いていた 1 マスに 2 か 4 が 1 枚増え、ほかのマスはそのまま残る。
-- 読み方: 動かした盤 `m` の空いているマス `i` があり、操作後の盤は、`m` の `i` 番目だけを 2 か 4 に変えたものになる。
def step_adds_one_tile : Prop :=
  ∀ s dir d, shift dir s.board ≠ s.board →
    ∃ i v, i < 16 ∧ (shift dir s.board).cells[i]? = some 0 ∧ (v = 2 ∨ v = 4) ∧
      (step s dir d).board.cells = (shift dir s.board).cells.set i v

-- 何も動かない操作では、盤もスコアも変わらない。盤が変わる操作では、盤の数字の合計が必ず 2 か 4 増える。
-- 読み方: 動かした結果が元の盤と同じなら、状態は元のまま。違えば、合計の増え方は 2 か 4 のどちらかになる。
def step_refuses_or_grows : Prop :=
  ∀ s dir d,
    (shift dir s.board = s.board → step s dir d = s) ∧
    (shift dir s.board ≠ s.board →
      total (step s dir d).board = total s.board + 2 ∨
      total (step s dir d).board = total s.board + 4)

-- ゲームが終わるのは、上下左右のどの向きにも動かせなくなったときで、それ以外では終わらない。
-- 読み方: タイルが 1 枚以上ある盤では、終了の判定が真であることと、4 つの向きすべてで動かした結果が元の盤と同じであることは、同じ意味になる。
def over_iff_stuck : Prop :=
  ∀ b, tiles b.cells ≠ [] → (isOver b = true ↔ ∀ dir, shift dir b = b)

-- ゲームが終わったあとは、どの操作をしても、盤もスコアも変わらない。
-- 読み方: 終了の判定が真なら、どの向きと乱数で操作しても、状態は元のまま。
def over_is_final : Prop := ∀ s dir d, isOver s.board = true → step s dir d = s

-- 新しいゲームは、2 か 4 のタイルがちょうど 2 枚で、スコアは 0。ベストスコアは残り、必ず次の操作ができる。
-- 読み方: どの乱数でも、タイルは 2 枚で、どれも 2 か 4。スコアは 0、ベストスコアは渡した値で、終了の判定は偽になる。
def new_game_starts_right : Prop :=
  ∀ best d1 d2,
    tileCount (newGame best d1 d2).board = 2 ∧
    (∀ v ∈ tiles (newGame best d1 d2).board.cells, v = 2 ∨ v = 4) ∧
    (newGame best d1 d2).score = 0 ∧ (newGame best d1 d2).best = best ∧
    isOver (newGame best d1 d2).board = false

-- どれだけ遊んでも、タイルの数字は 2、4、8、16 と続く数だけになり、スコアがベストスコアを上回ったまま残ることはない。
-- 読み方: 新しいゲームからどの操作を何回行っても、盤のタイルはすべて 2 の累乗 (2 以上) で、スコアはベストスコア以下になる。
def play_stays_valid : Prop :=
  ∀ best d1 d2 ops,
    (∀ v ∈ tiles (play (newGame best d1 d2) ops).board.cells, IsTile v) ∧
    (play (newGame best d1 d2) ops).score ≤ (play (newGame best d1 d2) ops).best

-- ベストスコアは、これまでのベストスコアと、今のスコアの大きいほうになり、下がらない。
-- 読み方: 操作の前にスコアがベストスコア以下なら、操作後のベストスコアは、操作前のベストスコアと操作後のスコアの大きいほうに等しい。
def best_is_highest : Prop :=
  ∀ s dir d, s.score ≤ s.best → (step s dir d).best = max s.best (step s dir d).score

-- 空いているマスは、どれも同じ確率で選ばれる。
-- 読み方: 空いているマスが `n` 個 (1 から 16) のとき、720720 通りの乱数のうち `k` 番目のマスを選ぶものは、どの `k` でもちょうど 720720 ÷ n 通りになる。
def cells_are_equally_likely : Prop :=
  ∀ n k, 1 ≤ n → n ≤ 16 → k < n →
    ((List.range cellRange).filter (fun r => r % n = k)).length * n = cellRange

-- 新しいタイルは、10 回に 1 回の割合で 4、それ以外は 2 になる。
-- 読み方: 10 通りの乱数のうち、4 になるものはちょうど 1 通り、2 になるものはちょうど 9 通り。
def four_is_one_in_ten : Prop :=
  ((List.range valueRange).filter (fun r => newTile r = 4)).length = 1 ∧
  ((List.range valueRange).filter (fun r => newTile r = 2)).length = 9

-- 2048 のタイルの枚数は、「2048 ができた」と判定した操作でだけ増える。
-- 読み方: 操作で 2048 のタイルが増えたなら、その操作の判定は真になる。
def new_2048_is_noticed : Prop :=
  ∀ s dir d,
    (step s dir d).board.cells.count 2048 > s.board.cells.count 2048 → makes2048 s dir = true

end Dopa2048
```

ルールを述べているが、条件にしなかったもの:

| Criteria | Reason |
|---|---|
| R-2.2, R-2.3, R-2.4 | キーや指の動きから向きを決める規則で、対応の表をそのまま書くことになる。画面のテストで確かめる |
| R-3.4 のうち保存、R-3.5, R-6.3, R-6.5, R-6.6 | 端末への保存の規則で、モデルの外にある。画面のテストで確かめる |
| R-5.4, R-5.5 | 演出の強さは決めた式そのもので、条件が式の言い換えになる。`effectFor` のテストで確かめる |

`handle` の出力のうち `motions` と、`merges`、`spawned` のマスの番号は、演出のための情報なので、モデルにない。`motions` のとおりにタイルを動かすと操作後の盤になることを、Python のテストで確かめる。
