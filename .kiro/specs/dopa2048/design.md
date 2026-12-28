# Design Document

## Overview
**Purpose**: ブラウザーで URL を開くだけで遊べる 2048「dopa2048」を、PC とスマートフォンを使うプレイヤーに届ける。

**Users**: プレイヤーは、矢印キー、WASD キー、マウスのドラッグ、スワイプのどれかでタイルを動かす。ログインやインストールは要らない。

**Impact**: リポジトリには、プラグインの設定ファイルと仕様の文書しかない。この仕様で、ゲーム、テスト、公開の設定を新しく作る。

ゲームのルールは Python で書き、ブラウザーの中の MicroPython で実行する。MicroPython は、小さな Python の実行環境である。画面、操作の受け取り、演出、効果音、保存は JavaScript で作る。サーバーのプログラムはなく、できあがったファイルを GitHub Pages で配信する。

### Goals
- 要件 1 から 6 のすべての条件を満たす。
- ルールの正しさを、Lean のモデルと証明、および Python との比較テストで確かめる。
- 最初に読み込む量を、圧縮した状態で 400 KB 以下にする。

### Non-Goals
- 要件の Out of scope にある機能（続きから遊ぶ、1 手戻す、振動、共有、通信なしのプレイ、盤の大きさの選択、ログイン、日本語以外の表示）
- 最新版の Chrome、Edge、Safari、Firefox 以外での動作の保証
- この文書の「board-view.js と style.css」の節に書いた最小の画面より小さい画面での、読みやすさの保証

## Boundary Commitments

### This Spec Owns
- ゲームのルール: 盤、移動、合体、新しいタイル、スコア、終了の判定
- 画面と操作: 表示、演出、効果音、入力の受け取り、案内と確認の画面
- 端末に保存するデータの形: ベストスコアと効果音の設定（「Data Models」）
- 配信するファイルの組み立てと、GitHub Pages へ公開する設定ファイル

### Out of Boundary
- GitHub のリポジトリの設定。GitHub Pages を有効にする操作は、権限を持つ人が行う。
- MicroPython 本体の改造
- 記録を預かるサーバーと、利用者の管理

### Allowed Dependencies
- 配信するもの: `@micropython/micropython-webassembly-pyscript` 1.29.0-6 の 2 ファイルだけ。ほかの外部のファイル、フォント、サービスは読み込まない。
- 開発とテストに使うもの: 「Technology Stack」の表にあるもの
- 依存の向きは「Architecture」の図のとおりとする。`rules/` のプログラムは、画面、保存、ブラウザーの機能を使わず、それらに依存しない。

### Revalidation Triggers
- 端末に保存するデータの形の変更。前の版のデータを読めることを確かめ直す。
- Python と JavaScript の間でやり取りする JSON の形の変更
- ルールの変更。Lean のモデル、証明、比較テストをやり直す。
- MicroPython のバージョンの変更。比較テストとブラウザーでのテストをやり直す。

## Architecture

### Architecture Pattern & Boundary Map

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

- **形**: 計算と画面を分ける。Python のルールは、入力から結果を返す関数だけにし、状態を中に持たない。今の状態は、画面の側が 1 つだけ持つ。
- **Python と JavaScript のやり取り**: JavaScript が JSON の文字列を 1 つ渡し、Python が JSON の文字列を 1 つ返す。
- **依存の向き**: 図では、矢印の元のファイルが、矢印の先のファイルを読み込む。逆向きには読み込まない。型の定義 `types.js` は、どのファイルからも使ってよい。`board-view.js`、`effects.js`、`sound.js`、`input.js`、`dialogs.js` は、互いに読み込まない。
- **Steering**: `.kiro/steering/` はまだない。計測とテストのコマンドを書いた `tech.md` は、最初のタスクで作る。

### Technology Stack

| Layer | Choice / Version | Role in Feature | Notes |
|-------|------------------|-----------------|-------|
| ルール | Python。MicroPython 1.29.0-6 で実行する | 盤とスコアの計算 | CPython 3.13 でも同じファイルが動くように書く |
| 画面 | HTML、CSS、JavaScript の ES モジュール | 表示、入力、演出、効果音 | 画面用のライブラリは使わない。型は JSDoc で書く |
| 保存 | ブラウザーの localStorage | ベストスコアと効果音の設定 | 「Data Models」を参照 |
| Python の開発 | uv、pytest 9.2.0、pytest-cov 7.1.0、ruff 0.17.8 | テストと検査 | `uv.lock` で固定する |
| JavaScript の開発 | Node.js 22 (22.22.2 以上)、Vitest 5.1.2、jsdom 31.3.0、StrykerJS 10.3.0、TypeScript 7.1.2、ESLint 10.17.0 | テストと検査。TypeScript は型の検査だけに使う | `package-lock.json` で固定する。`@vitest/coverage-v8` と `@stryker-mutator/vitest-runner` は、それぞれ本体と同じバージョンにする |
| ブラウザーのテスト | `@playwright/test` 1.63.0、Chromium | 本物のブラウザーでの確認 | 開発環境に入っているブラウザーと合うバージョンにした |
| ルールの証明 | Lean 4.37.1 | モデルと証明 | `lean/lean-toolchain` で固定する |
| 公開 | GitHub Pages、GitHub Actions | 配信と公開 | 公開元に GitHub Actions を選ぶ |

## Design Decisions

### ルールは MicroPython で動かす (1.2, 1.3, 1.6)
- **Decision**: ブラウザーの中の Python に MicroPython を使う。brief で候補に挙げた Pyodide は使わない。
- **Why**: 読み込む量は、圧縮した状態で約 0.23 MB で、Pyodide の約 6.3 MB より小さい。スマートフォンに近い条件（処理速度を 4 分の 1、通信を 9 Mbps に制限した Chromium）で測ると、使えるようになるまでの時間は MicroPython が 0.6 秒、Pyodide が 13.3 秒だった。このゲームの計算には、標準機能の一部しか要らない。「ゲームの計算をする Python は、ブラウザーの中で動かす」という決定 (Q-01) は変わらない。
- **Not chosen**: Pyodide。CPython とほぼ同じものが動くが、待ち時間が長く、iPhone の Safari でメモリーが足りなくなる心配も大きい。

### MicroPython のファイルを、ゲームと同じ場所から配信する (1.1, 1.4)
- **Decision**: npm で取得した 2 つのファイルを、組み立てのときに配信物へコピーする。外部の配信サービス (CDN) は使わない。
- **Why**: 外部のサービスが止まっても遊べる。外部と通信できない環境でもテストできる。
- **Not chosen**: CDN から読み込む方法。読み込みに失敗する原因が増える。

### Python のルールは状態を持たない (2.1, 2.5-2.11, 3.2, 3.3, 4.3, 4.4)
- **Decision**: Python の入口は `handle(request: str) -> str` の 1 つだけにする。状態と乱数は、呼び出すたびに JSON で渡す。
- **Why**: Lean のモデルと同じ入力で比べられる。乱数も入力なので、テストの結果が毎回同じになる。文字列だけを渡すので、JavaScript と Python の間で参照が残らず、長く遊んでもメモリーが増えにくい。
- **Not chosen**: Python のオブジェクトにゲームの状態を持たせる方法。画面の側と状態が二重になる。

### 均等な確率は、0 から 720719 までの整数で作る (2.9, 2.10)
- **Decision**: 新しいタイルのマスは、`cell` を空いているマスの数で割った余りで選ぶ。`cell` は 0 以上 720720 未満の整数とする。数字は、0 以上 10 未満の整数 `value` が 0 なら 4、それ以外なら 2 にする。
- **Why**: 720720 は 1 から 16 までのどの数でも割り切れるので、空いているマスがいくつでも、選ばれる確率が等しくなる。これは Lean で証明した。
- **Not chosen**: 小数に空いているマスの数を掛ける方法。均等になることを、そのまま証明できない。

### 端末に保存するデータは、1 つのキーに JSON で置く (3.4, 3.5, 6.3, 6.5, 6.6)
- **Decision**: localStorage のキー `dopa2048` に `{"version":1,"best":<整数>,"sound":<真偽値>}` を保存する。この形は、次の版のゲームでも読める必要があるので、後から変えにくい。
- **Why**: 項目を足しても、前の版のデータをそのまま読める。GitHub Pages では、同じ持ち主のほかのサイトと保存場所を共有するので、キーにゲームの名前を付ける。
- **Not chosen**: 項目ごとに別のキーを使う方法。データ形式のバージョンを記録しにくい。

### 失敗の画面は、JavaScript のファイルを読み込めなくても出せるようにする (1.3, 1.4, 1.5)
- **Decision**: 読み込み中の画面と失敗の画面は、`index.html` に最初から書いておく。どの画面を見せるかは、`<html>` の `data-phase` 属性で切り替える。`index.html` の先頭に直接書いた小さなスクリプトが、読み込みを見張る。`loading` のまま 60 秒たつか、ファイルの取得の失敗やプログラムのエラーが起きると、`failed` にする。`style.css` は、組み立てのときに `index.html` の中へ入れる。「もう一度読み込む」は、ページ全体を読み込み直す。
- **Why**: JavaScript のファイルを取得できないときも、応答が返らないまま止まったときも、案内を出せる。見た目の指定も `index.html` に入っているので、CSS だけが届かないことはない。一度失敗したモジュールは、同じページの中では再び取得されないブラウザーがあるので、ページ全体を読み込み直すのが確実である。
- **Not chosen**: 失敗した部分だけを JavaScript で取得し直す方法と、時間の計測を `startApp` で始める方法。どちらも、`main.js` を取得できないときには使えない。

### 画面を揺らすのは 512 からにする (5.5, 5.6)
- **Decision**: 合体してできた数字が 512 以上のとき、画面を揺らす。
- **Why**: 512 は、2048 に近づいたと感じられる最初の大きな数字で、1 回のゲームで何度も続けて作るものではない。64 や 128 から揺らすと、揺れが続いて数字を読みにくい。
- **Not chosen**: 2048 だけで揺らす方法。多くのゲームで、一度も揺れない。

### 高さの低い画面では、盤を横長にする (1.2, 5.3)
- **Decision**: 盤を置ける高さが 296 px より短い画面では、盤の幅を 296 px に保ち、高さだけを縮める。マスとタイルも横長になる。
- **Why**: 6 桁の「131072」を 16 px で表示するには、盤の幅が約 296 px 要る。スマートフォンを横向きにすると、ページを表示できる高さが 232 px ほどになることがあり、正方形の盤では数字が入らない。横の幅には余裕があるので、盤を横長にすれば、数字を小さくせずに全体を見せられる。
- **Not chosen**: 盤を正方形のままにして数字を小さくする方法と、ページを縦にスクロールさせる方法。前者は数字が読みにくく、後者はスワイプの操作と重なる。

### 演出は HTML の要素と CSS で作る (5.4)
- **Decision**: 光と粒は、盤に重ねた要素を CSS のアニメーションで動かす。終わった要素は消す。
- **Why**: 1 回の操作で出る粒は最大でも 300 個ほどで、短い時間で消える。粒の数を、画面の部品のテストで確かめられる。
- **Not chosen**: Canvas や WebGL。大量の粒には向くが、この量では仕組みが複雑になるだけである。

### 配信物は、内容ごとに名前の違うフォルダーに入れる (1.1, 1.4)
- **Decision**: JavaScript、Python、MicroPython のファイルを `app-<内容から計算した 12 文字>/` に入れる。
- **Why**: 新しい版を公開した直後に、ブラウザーに残った古いファイルと新しいファイルが混ざって動かなくなることを防ぐ。
- **Not chosen**: いつも同じ名前で配信する方法。Python と JavaScript の版がずれることがある。

## File Structure Plan

すべて新しく作る。`lean/` は、設計の段階で作成済みである。

### Directory Structure
```
rules/
└── dopa2048_rules.py        # ルール。入口は handle だけ
web/
├── index.html               # 画面の枠と、読み込みを見張るスクリプト。{{APP}} と {{STYLE}} は組み立てで置き換える
├── style.css                # 色、配置、文字の大きさ、アニメーション、data-phase による切り替え
├── THIRD_PARTY.txt          # MicroPython のライセンス (MIT) の表示
└── js/
    ├── main.js              # ブラウザーの機能を集めて startApp を呼ぶ
    ├── app.js               # 読み込みから開始までの流れ (startApp)
    ├── runtime.js           # MicroPython とルールの取得と、handle への接続
    ├── game-screen.js       # 遊ぶ画面。状態を持ち、部品をつなぐ (mountGame)
    ├── engine.js            # handle の呼び出し、乱数の作成、JSON の変換
    ├── board-view.js        # 盤とタイルの表示、動くアニメーション
    ├── effects.js           # 演出の強さ (effectFor) と、光、粒、揺れの表示
    ├── sound.js             # 効果音
    ├── input.js             # キー、ドラッグ、スワイプを向きに変える
    ├── dialogs.js           # 確認の画面、終了の案内、達成の演出
    ├── storage.js           # 端末への保存と読み出し
    └── types.js             # JSDoc の型の定義
scripts/
└── build_site.py            # dist/ を組み立てる
tests/
├── python/
│   ├── test_rules.py            # handle のテスト
│   ├── test_rules_vs_model.py   # handle と Lean のモデルの比較
│   ├── oracle.py                # Lean のプログラムを呼ぶ補助
│   ├── micropython_runner.mjs   # MicroPython で handle を実行する補助
│   └── test_build_site.py       # 組み立てのテスト
├── web/
│   ├── browser.js               # jsdom にない機能の代わり。全テストで共有する
│   ├── helpers.js               # 偽の時計と保存先、本物のルールの用意
│   ├── app.test.js
│   ├── game-screen.test.js
│   └── effects.test.js
└── browser/
    └── game.spec.js             # Playwright のテスト
lean/                            # 作成済みのモデル
.github/workflows/pages.yml      # テスト、組み立て、公開
.kiro/steering/tech.md           # 計測とテストのコマンド (sdd-commands) だけを書く
pyproject.toml, uv.lock          # Python の開発環境、pytest と ruff の設定
package.json, package-lock.json  # JavaScript の開発環境とコマンド
vitest.config.js, stryker.config.json, playwright.config.js, eslint.config.js, tsconfig.json
.gitignore                       # dist/、node_modules/、.venv/、レポート
README.md                        # 遊び方、開発の準備、コマンド、公開の手順
```

### Modified Files
- なし。既存のファイルは変えない。

## Commands

開発環境は `uv sync` と `npm ci` で用意する。Lean は `elan` で入れる（README.md に手順を書く）。

| Command | Purpose |
|---|---|
| `uv run python scripts/build_site.py` | `dist/` を組み立てる |
| `uv run python -m http.server 4173 -d dist` | 手元で遊ぶ |
| `uv run pytest` | Python のテスト。比較テストには Lean と Node.js が要る |
| `uv run ruff check` | Python の検査。関数の大きさも調べる |
| `npm test` | JavaScript のテスト (Vitest) |
| `npm run coverage` | JavaScript のカバレッジ |
| `npm run mutation` | JavaScript のミューテーションテスト (StrykerJS) |
| `npm run lint` | ESLint と型の検査。関数の大きさも調べる |
| `npm run test:browser` | ブラウザーのテスト。`dist/` の組み立てと配信も行う |

- Chromium がまだない環境では、先に `npx playwright install chromium` を実行する。環境変数 `PLAYWRIGHT_BROWSERS_PATH` で、すでにあるブラウザーを使っている環境では要らない。
- `tech.md` の `targets` は 2 つとする。`python` は `rules/*.py` と `scripts/*.py`、`web` は `web/js/**/*.js` を対象にする。`python` には `mutation` を書かず、プラグインの `sdd_mutate.py` で測る。
- `main.js` は、本物のブラウザーの機能をつなぐだけのファイルである。`main.js` と、`index.html` に書いたスクリプトは、Vitest のカバレッジとミューテーションの対象から外し、「測っていないもの」として報告する。`game.spec.js` が、この 2 つを通して画面を動かす。
- `runtime.js` の `fetchParts` は、本物の通信が要るので、Vitest では実行しない。`runtime.js` は対象から外さず、`fetchParts` の部分を「測っていないもの」として報告する。この関数は、`game.spec.js` の B-1 から B-4 が動かす。

## System Flows

### 読み込みから開始まで

```mermaid
stateDiagram-v2
    [*] --> loading
    loading --> playing: 読み込み完了
    loading --> failed: 取得の失敗、エラー、60 秒の経過
    failed --> loading: もう一度読み込む
```

- `loading`、`playing`、`failed` は、`data-phase` の値である。
- `failed` にする役割は 2 つに分ける。どちらも、`loading` のときだけ `failed` に変える。
  - `index.html` のスクリプト: ページを開いてからの 60 秒を数える。`main.js` とそれが読み込むファイルの取得の失敗と、プログラムのどこでも処理されなかったエラーも見張る。
  - `startApp`: `fetchParts`、`connectRules`、最初の `new`、`mountGame` のどれかが失敗したときに変える。
- `failed` になったあとに読み込みが終わっても、`startApp` はゲームを始めない。
- 「もう一度読み込む」は、ページを読み込み直す。

### 遊ぶ画面

```mermaid
stateDiagram-v2
    [*] --> playing
    playing --> playing: タイルを動かす
    playing --> confirming: 最初からやり直す
    confirming --> playing: 続ける
    confirming --> playing: やり直す
    playing --> over: 動かせるタイルがない
    over --> playing: 最初からやり直す
```

- `confirming` のときと `over` のときは、タイルを動かす操作を無視する。
- `confirming` で「続ける」を選ぶか Esc キーを押すと、盤とスコアはそのままで戻る。「やり直す」を選ぶと、新しいゲームになる。
- 1 枚も動かしていなくても、終了していなければ「ゲームの途中」なので、確認の画面を出す。

### タイルを動かす操作 1 回

```mermaid
sequenceDiagram
    participant Input as input.js
    participant Screen as game-screen.js
    participant Rules as dopa2048_rules.py
    participant View as board-view.js
    Input->>Screen: 向き
    Screen->>Rules: 状態、向き、乱数
    Rules-->>Screen: 新しい状態、動き、合体、終了
    Screen->>Screen: 保存、スコアの表示、効果音
    Screen->>View: 動きと新しい盤
    View-->>Screen: 120 ミリ秒後に移動の終わり
    Screen->>Screen: 演出、達成の表示、終了の案内
```

- 前の移動の途中で次の操作が来たら、前の移動の終わりの処理（合体と新しいタイルの表示、演出、達成の表示）をすぐに行い、次の操作を始める。操作はためない。新しいゲームを始めるときも同じにする。
- `changed` が偽なら、何も表示し直さない。

## Requirements Traceability

| Requirement | Summary | Components | Interfaces | Flows |
|-------------|---------|------------|------------|-------|
| 1.1 | 誰でも URL で遊べる | build_site.py、pages.yml | `build_site.main` | — |
| 1.2 | PC とスマートフォン | index.html、style.css、input.js | `mountGame` | — |
| 1.3 | 読み込み中の画面 | index.html、app.js | `startApp` | 読み込みから開始まで |
| 1.4 | 失敗の案内とボタン | index.html、style.css、app.js、runtime.js | `startApp` | 読み込みから開始まで |
| 1.5 | 読み込みのやり直し | index.html | `startApp` | 読み込みから開始まで |
| 1.6 | 完了後に新しいゲーム | app.js、engine.js | `startApp` | 読み込みから開始まで |
| 2.1 | 4×4 マスに 2 枚 | dopa2048_rules.py、board-view.js | `handle` | — |
| 2.2-2.4 | キー、ドラッグ、スワイプ | input.js | `mountGame` | タイルを動かす操作 |
| 2.5-2.8 | 移動と合体 | dopa2048_rules.py、board-view.js | `handle` | タイルを動かす操作 |
| 2.9-2.10 | 新しいタイル | dopa2048_rules.py、engine.js | `handle` | — |
| 2.11 | 動かない操作 | dopa2048_rules.py、game-screen.js | `handle`、`mountGame` | タイルを動かす操作 |
| 3.1 | スコアの表示 | game-screen.js | `mountGame` | — |
| 3.2-3.3 | スコアの計算 | dopa2048_rules.py | `handle` | — |
| 3.4-3.5 | ベストスコアの保存 | dopa2048_rules.py、storage.js | `mountGame`、`startApp` | — |
| 4.1-4.2 | 2048 の達成 | dopa2048_rules.py、dialogs.js | `mountGame` | タイルを動かす操作 |
| 4.3-4.4 | 終了 | dopa2048_rules.py、dialogs.js | `handle`、`mountGame` | 遊ぶ画面 |
| 4.5-4.9 | やり直し | game-screen.js、dialogs.js | `mountGame` | 遊ぶ画面 |
| 5.1, 5.7 | 名前と日本語 | index.html、dialogs.js、game-screen.js | `mountGame` | — |
| 5.2-5.3 | 色と読みやすさ | style.css、board-view.js | `mountGame` | — |
| 5.4-5.6 | 合体の演出と揺れ | effects.js | `effectFor`、`mountGame` | タイルを動かす操作 |
| 6.1-6.2 | 効果音 | sound.js | `mountGame` | タイルを動かす操作 |
| 6.3, 6.6 | 効果音の最初の設定 | storage.js、app.js | `startApp` | — |
| 6.4-6.5 | 切り替えボタン | game-screen.js、storage.js | `mountGame` | — |

## Components and Interfaces

| Component | Domain/Layer | Intent | Req Coverage | Key Dependencies (P0/P1) | Contracts |
|-----------|--------------|--------|--------------|--------------------------|-----------|
| dopa2048_rules.py | ルール | 次の状態を計算する | 2.1, 2.5-2.11, 3.2-3.4, 4.1, 4.3, 4.4 | なし | Service |
| runtime.js | 読み込み | ルールを使えるようにする | 1.3-1.6 | MicroPython (P0) | Service |
| app.js | 読み込み | 開始までの流れを進める | 1.3-1.6, 3.5, 6.3, 6.6 | runtime.js、engine.js、game-screen.js (P0) | State |
| engine.js | 画面 | 乱数を作り、ルールを呼ぶ | 2.9, 2.10 | dopa2048_rules.py (P0) | Service |
| game-screen.js | 画面 | 状態を持ち、部品をつなぐ | 1.2, 3.1, 4.5-4.9, 6.4, 6.5 | engine.js (P0) | State |
| board-view.js | 画面 | 盤とタイルを表示する | 2.1, 2.5, 2.6, 5.2, 5.3 | なし | — |
| effects.js | 画面 | 光、粒、揺れを表示する | 5.4-5.6 | なし | Service |
| sound.js | 画面 | 効果音を鳴らす | 6.1, 6.2 | Web Audio (P1) | Service |
| input.js | 画面 | 操作を向きに変える | 2.2-2.4 | なし | Event |
| dialogs.js | 画面 | 確認、終了、達成を表示する | 4.1-4.3, 4.6-4.9 | なし | — |
| storage.js | 保存 | 端末に保存し、読み出す | 3.4, 3.5, 6.3, 6.5, 6.6 | localStorage (P1) | State |
| build_site.py | 公開 | 配信物を組み立てる | 1.1 | npm の MicroPython (P0) | Batch |

### ルール

#### dopa2048_rules.py

| Field | Detail |
|-------|--------|
| Intent | 状態、向き、乱数から、次の状態と画面に必要な情報を計算する |
| Requirements | 2.1, 2.5-2.11, 3.2, 3.3, 3.4, 4.1, 4.3, 4.4 |

**Contracts**: Service [x] / API [ ] / Event [ ] / Batch [ ] / State [ ]

##### Service Interface

```python
def handle(request: str) -> str: ...
```

型を TypeScript の書き方で示す。盤の 16 マスは、上の行から順に、各行は左から順に 0 から 15 の番号で表す。空いているマスは 0 とする。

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

**Implementation Notes**
- Integration: MicroPython には `typing`、`dataclasses`、`__future__` がない。`json` だけを読み込み、型は組み込みの書き方 (`list[int]` など) で書く。
- Validation: 同じ入力を CPython と MicroPython の両方で実行し、Lean のモデルと比べる。
- Risks: 2 つの Python の違い。両方で比較テストを行って見つける。

### 読み込み

#### runtime.js と app.js

| Field | Detail |
|-------|--------|
| Intent | MicroPython とルールを取得し、ゲームを始める |
| Requirements | 1.3, 1.4, 1.5, 1.6, 3.5, 6.3, 6.6 |

**Contracts**: Service [x] / API [ ] / Event [ ] / Batch [ ] / State [x]

##### Service Interface

```typescript
type RuleHandler = (request: string) => string;
type Parts = { interpreter: MicroPython; source: string };   // 実行環境と、ルールのプログラム
function fetchParts(base: URL): Promise<Parts>;              // runtime.js。通信する
function connectRules(parts: Parts): RuleHandler;            // runtime.js。通信しない

type Clock = { setTimeout(run: () => void, ms: number): number; clearTimeout(id: number): void };
type AppDeps = {
  fetchParts: () => Promise<Parts>;
  storage: Pick<Storage, "getItem" | "setItem">;
  clock: Clock;                                              // mountGame に渡す
  random: () => number;                                      // 0 以上 1 未満。本番では Math.random
};
function startApp(root: HTMLElement, deps: AppDeps): Promise<void>;  // app.js。失敗しても reject しない
```

- `root` は、`data-phase` を持つ要素である。本番では `<html>` を渡す。
- `main.js` が渡す `storage` は、`localStorage` を呼び出しのたびに参照する。`localStorage` を参照しただけでエラーになるように設定されたブラウザーでも、ゲームを始められるようにするためである。
- `fetchParts` は、応答の状態が成功でないときも失敗とする。
- `startApp` は、読み込みが終わったときに `data-phase` が `loading` なら、保存した設定を読み、`new` を 1 回呼び、結果を `mountGame` に渡してから `playing` にする。60 秒の計測は `index.html` のスクリプトが受け持ち、`startApp` は行わない。
- 失敗の理由は、画面には出さず、`console.error` に出す。ルールのファイル (`dopa2048_rules.py`) の応答の状態が成功でないときの理由には、そのファイルの URL と、HTTP のステータスコード（500 など）を入れる。MicroPython のファイルを取得できないときは、ブラウザーか MicroPython が出したエラーをそのまま理由にする。
- 「もう一度読み込む」ボタンは、`main.js` が動かなくても使えるように、`index.html` のスクリプトがページの読み込み直しにつなぐ。

### 画面

#### engine.js と game-screen.js

| Field | Detail |
|-------|--------|
| Intent | 今の状態を持ち、操作の結果を各部品に渡す |
| Requirements | 1.2, 2.9-2.11, 3.1, 3.4, 4.1-4.9, 5.1, 5.7, 6.1-6.5 |

**Contracts**: Service [x] / API [ ] / Event [ ] / Batch [ ] / State [x]

##### Service Interface

```typescript
type GameProps = {
  handle: RuleHandler;
  first: Result;                       // 最初に表示する結果
  settings: { best: number; sound: boolean };
  storage: AppDeps["storage"];
  clock: Clock;
  random: () => number;
};
function mountGame(root: HTMLElement, props: GameProps): void;   // game-screen.js
```

- `engine.js` は、`random` から `cell = floor(random() * 720720)`、`value = floor(random() * 10)` を作る。
- `handle` がエラーを起こしたら、盤を変えず、`console.error` に出す。プログラムの間違いでしか起きない。
- `best` が増えるたびに保存する。

##### State Management
- State model: 今の `State`、`over`、確認の画面を開いているか、効果音のオンとオフ
- Persistence & consistency: ベストスコアと効果音の設定だけを保存する。盤は保存しない。
- Concurrency strategy: ルールの計算は同期の呼び出しなので、操作の処理が重なることはない。

#### 画面の文字と役割

テストは、この文字と役割で要素を探す。

| Place | Text | Role |
|---|---|---|
| 見出し | dopa2048 | heading |
| 読み込み中 | 読み込み中… | status |
| 失敗 | 読み込みに失敗しました / 通信の状態を確かめて、もう一度お試しください。 | alert |
| 失敗のボタン | もう一度読み込む | button |
| スコア | スコア / ベストスコア | group。ラベルと数字 |
| 切り替え | 効果音 | button。オンとオフを `aria-pressed` と「オン」「オフ」の文字で示す |
| やり直し | 最初からやり直す | button |
| 盤 | 盤 | group。タイルは数字の文字を持つ |
| 確認 | 最初からやり直しますか？ / 今の盤とスコアは消えます。 | dialog |
| 確認のボタン | やり直す / 続ける | button |
| 達成 | 2048 達成！ | status |
| 終了 | ゲーム終了 / スコア <数字> | alert |
| 終了のボタン | もう一度遊ぶ | button |

- 確認の画面には、HTML の `<dialog>` を使う。`showModal` で開くので、開いている間は、背後のボタンを押せない。背景は半透明にし、効果音のボタンが今の設定とともに見えるように、確認の画面はそのボタンと重ならない位置に出す。切り替えたいときは、「続ける」か「やり直す」を選んでから押す。
- 終了の案内は、盤の上だけに重ねる。上にある効果音とやり直しのボタンは、そのまま押せる。
- 達成の演出は、盤の上に 2 秒間重ね、操作を妨げない (`pointer-events: none`)。表示の途中でもう一度 2048 ができたら、2 秒を数え直し、アニメーションも最初からやり直す。

#### input.js

- キー: 矢印キーと、`KeyW`、`KeyA`、`KeyS`、`KeyD` を受け取る。WASD は、日本語入力がオンでも動くように、文字ではなくキーの位置 (`event.code`) で判定する。Ctrl、Alt、Meta と同時に押されたものは無視する。矢印キーでは、ページのスクロールを止める。
- ドラッグとスワイプ: Pointer Events で同じように扱う。押した点から 24 px 以上動いた時点で、縦と横の動きの大きいほうを向きとし、1 回だけ動かす。同じなら横とする。指かボタンを離すまで、次は動かさない。2 本目の指と、マウスの左以外のボタンは無視する。
- 受け取る場所は、ボタンと確認の画面を除く画面全体とする。この場所では `touch-action: none` にして、ページが動かないようにする。

#### board-view.js と style.css

- タイルは、盤の中で位置を指定した要素とし、`motions` に従って CSS で 120 ミリ秒かけて動かす。
- 移動の終わりは、CSS のイベントではなく、`game-screen.js` から渡された `Clock` で 120 ミリ秒を数えて決める。終わったら、合体したタイルを 1 枚にし、新しいタイルを出し、`game-screen.js` に知らせる。
- `board-view.js` は、移動の終わりの処理をすぐに行う関数も持つ。数えている途中ならタイマーを取り消して、同じ処理を 1 回だけ行う。
- 画面の配置は 2 通りとする。大きさは、どれも CSS の px で表す。
  - 縦の配置: 見出し、スコア、ボタンの下に盤を置く。盤の高さは、画面の幅の 92%、画面の高さから盤より上の表示（見出し、スコア、ボタン）と余白の高さを引いた長さ、520 px のうち最も短いものにする。盤の幅は高さと同じにする。ただし、高さが 296 px より短いときは、幅は、296 px と、画面の幅の 92% のうち、短いほうにする。
  - 横の配置: 横向きで、幅が 480 px 以上、高さが 480 px 以下の画面で使う。見出し、スコア、ボタンを盤の左に置く。画面の上下の余白は 8 px とする。盤の高さは、画面の高さから上下の余白を引いた長さ（残りの高さ）と、画面の幅から左側の表示と余白を引いた長さ（残りの幅）の、短いほうにする。盤の幅は高さと同じにする。ただし、高さが 296 px より短いときは、幅は、296 px と、残りの幅のうち、短いほうにする。
  - 横の配置で画面の幅が 568 px より狭いときは、スコアとベストスコアを縦に並べ、画面の左右の余白を 8 px、左側の表示と盤との間を 12 px にして、盤の幅を確保する。
- 読みやすさを保証する最小の画面は、次の 3 つとする。どれか 1 つと比べて、幅も高さも同じかそれより大きい画面では、7 桁のスコアでも、ページをスクロールせずに全体が見え、すべての数字が 16 px 以上でタイルの中に収まる。
  - 幅 320 px、高さ 400 px
  - 幅 480 px、高さ 320 px
  - 幅 568 px、高さ 232 px。小型の iPhone を横向きにして、Safari で開いたときに近い
- この保証は、フォントの Inter で測って確かめた。数字の幅は端末のフォントによって変わり、最小の画面では余裕が 1 px もない。スマートフォンのフォントでの見え方は、公開したあとに実機で確かめる。
- 最小の画面より小さい画面でも、操作は受け付ける。ただし、数字が 16 px より小さくなることや、数字がタイルからはみ出すこと、画面の一部が見えなくなることがある。
- 数字の大きさは桁数で変える。文字と背景の明るさの比は 4.5 以上にする。
- 文字には、端末にあるフォント (`system-ui`) を使う。
- ページの背景は `#0B0B1A` とする。タイルの色は次の表のとおりとし、光は、文字の色と背景の色のうち、明るいほうの色で出す。131072 より大きい数字は、131072 と同じ色にする。

| 数字 | 文字 | 背景 | 数字 | 文字 | 背景 |
|---|---|---|---|---|---|
| 2 | `#7AE9FF` | `#0C2B31` | 1024 | `#FF7AD3` | `#310C25` |
| 4 | `#7AFFE9` | `#0C312B` | 2048 | `#0B0B1A` | `#F47AFF` |
| 8 | `#7AFFBD` | `#0C311F` | 4096 | `#0B0B1A` | `#BD7AFF` |
| 16 | `#7AFF7A` | `#0C310C` | 8192 | `#0B0B1A` | `#857AFF` |
| 32 | `#C8FF7A` | `#22310C` | 16384 | `#0B0B1A` | `#7AB2FF` |
| 64 | `#FFF47A` | `#312E0C` | 32768 | `#0B0B1A` | `#7ADEFF` |
| 128 | `#FFCE7A` | `#31230C` | 65536 | `#0B0B1A` | `#FFFF7A` |
| 256 | `#FFAB7A` | `#311A0C` | 131072 | `#0B0B1A` | `#FF7A7A` |
| 512 | `#FF7A9C` | `#310C15` | | | |

#### effects.js

```typescript
type Effect = {
  particles: number; glowPx: number; spreadPx: number; durationMs: number;
  shakePx: number; shakeMs: number;
};
function effectFor(value: number): Effect;
```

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

#### sound.js

- 音声ファイルは使わず、Web Audio で短い音を作る。1 回の操作で鳴らす音は 1 つとし、合体してできた最も大きい数字を 2 の `n` 乗とすると、高さを 220 × 2^(n / 6) Hz、長さを 0.12 秒にする。
- ブラウザーは、ユーザーの操作があるまで音を出さない。画面を押す、離す、キーを押すという操作のたびに、音を鳴らすための `AudioContext` を調べ、なければ作り、止まっていれば再開する。
- 音を出せないときは、エラーを画面に出さず、ゲームを続ける。
- iPhone では、消音の設定にしていると音が鳴らないことがある。これは端末の動作のままとする。

### 公開

#### build_site.py と pages.yml

**Contracts**: Service [ ] / API [ ] / Event [ ] / Batch [x] / State [ ]

##### Batch / Job Contract
- Trigger: `build_site.main(argv: list[str]) -> int`。`--out` で出力先（既定値は `dist`）、`--root` でリポジトリの場所を変えられる。
- Input / validation: `web/`、`rules/dopa2048_rules.py`、`node_modules` の `micropython.mjs` と `micropython.wasm`。足りないファイルがあれば、その名前を標準エラー出力に出し、1 を返す。
- Output / destination: `index.html`、`THIRD_PARTY.txt`、残りを入れた `app-<内容から計算した 12 文字>/`。中の配置は、`js/*.js` を直下、ルールを `rules/`、MicroPython を `runtime/` とする。`index.html` の `{{APP}}` をこのフォルダー名に、`{{STYLE}}` を `style.css` の内容に置き換える。URL はすべて相対にする。
- Idempotency & recovery: 出力先を空にしてから書く。同じ入力からは、同じ名前と内容ができる。空にするのは、出力先の中身が、前回の組み立てでできたもの（`index.html`、`THIRD_PARTY.txt`、`app-` で始まるフォルダー）だけのときに限る。ほかのファイルがあれば、間違った場所を消さないように、何もせずに 1 を返す。

`pages.yml` は、リポジトリの既定のブランチに変更が入ったときと、手動で実行したときに動く。Python と JavaScript のテスト（`boundary` の印のあるものを除く）、組み立て、公開の順に行い、テストが失敗したら公開しない。`boundary` の印のあるテストは、Lean やブラウザーの準備に時間がかかるので、公開の処理では動かさない。代わりに、実装の各タスクと最後の検証で実行し、合格してから既定のブランチに入れる。使う Actions は、バージョンをコミットの番号で固定する。

## Data Models

### Logical Data Model
端末に保存するデータは 1 件だけである。キーは `dopa2048`、値は JSON の文字列とする。

| Field | Type | Meaning | Default |
|---|---|---|---|
| `version` | 整数 | データ形式のバージョン。今は 1 | 1 |
| `best` | 0 以上の整数 | ベストスコア | 0 |
| `sound` | 真偽値 | 効果音がオンか | true |

**Consistency & Integrity**:
- 読むときは、項目ごとに調べる。ない項目や、型の違う項目だけを、既定値にする。JSON として読めなければ、すべて既定値にする。
- 書くときは、保存されている値をもう一度読んでから、変える項目だけを書き換える。この版で定義していない項目は、そのまま残す。
- `best` は、保存されている値と新しい値の大きいほうを書く。2 つのタブで遊んでも、低いスコアで上書きしない。
- 次の版で形を変えるときは、項目を足す。今ある項目の意味と型は変えない。

## Error Handling

### Error Strategy

| Situation | Response |
|---|---|
| MicroPython かルールを取得できない、途中で切れた | `startApp` が `failed` にし、失敗の案内と「もう一度読み込む」ボタンを出す |
| 開始の途中でエラーが起きた（`connectRules`、最初の `new`、`mountGame`） | `startApp` が `failed` にし、同じ案内を出す |
| `main.js` か、それが読み込むファイルを取得できない、実行中にエラーが起きた | `index.html` のスクリプトが `failed` にし、同じ案内を出す |
| 応答が返らず、60 秒たっても始まらない | `index.html` のスクリプトが `failed` にし、同じ案内を出す |
| 端末に保存できない、読めない | ゲームは続ける。ベストスコアは、そのページを開いている間だけ残る |
| 音を出せない | 音を出さずに続ける |
| 遊んでいる途中で、ルールがエラーを返した | 盤を変えず、`console.error` に出す |

### Monitoring
利用者の記録は集めない。公開の成否は GitHub Actions の結果で分かる。

## Lean Model

モデルは `lean/Models/dopa2048/` にある。15 件の条件をすべて証明し、プラグインの Lean の検査に合格した。証明のない条件はない。

| Condition | Meaning | Criteria |
|---|---|---|
| `shift_keeps_total` | 動かして合体させても、盤の数字の合計は変わらない。 | 2.5, 2.6 |
| `shift_packs` | タイルは、動かす先の端まで隙間なく詰まる。 | 2.5 |
| `slide_merges_once_from_edge` | タイルは並び順を変えず、隣り合う同じ数字のタイルだけが、端に近い組から、1 回の操作で 1 度だけ合体する。 | 2.5, 2.6, 2.7, 2.8 |
| `score_matches_board` | 1 回の操作で入るスコアは、盤の変化と正確に一致する。取りこぼしも、二重の加算もない。 | 3.3 |
| `moved_leaves_room` | 盤が変わった操作のあとには、新しいタイルを置けるマスが必ずある。 | 2.9 |
| `step_adds_one_tile` | 盤が変わった操作では、空いていた 1 マスに 2 か 4 が 1 枚増え、ほかのマスはそのまま残る。 | 2.9, 2.10 |
| `step_refuses_or_grows` | 何も動かない操作では、盤もスコアも変わらない。盤が変わる操作では、盤の数字の合計が必ず 2 か 4 増える。 | 2.9, 2.11 |
| `over_iff_stuck` | ゲームが終わるのは、上下左右のどの向きにも動かせなくなったときで、それ以外では終わらない。 | 4.3 |
| `over_is_final` | ゲームが終わったあとは、どの操作をしても、盤もスコアも変わらない。 | 4.4 |
| `new_game_starts_right` | 新しいゲームは、2 か 4 のタイルがちょうど 2 枚で、スコアは 0。ベストスコアは残り、必ず次の操作ができる。 | 2.1, 3.2 |
| `play_stays_valid` | どれだけ遊んでも、タイルの数字は 2、4、8、16 と続く数だけになり、スコアがベストスコアを上回ったまま残ることはない。 | 2.6, 3.4 |
| `best_is_highest` | ベストスコアは、これまでのベストスコアと、今のスコアの大きいほうになり、下がらない。 | 3.4 |
| `cells_are_equally_likely` | 空いているマスは、どれも同じ確率で選ばれる。 | 2.9 |
| `four_is_one_in_ten` | 新しいタイルは、10 回に 1 回の割合で 4、それ以外は 2 になる。 | 2.10 |
| `new_2048_is_noticed` | 2048 のタイルの枚数は、「2048 ができた」と判定した操作でだけ増える。 | 4.1 |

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
| 2.2, 2.3, 2.4 | キーや指の動きから向きを決める規則で、対応の表をそのまま書くことになる。画面のテストで確かめる |
| 3.4 のうち保存、3.5, 6.3, 6.5, 6.6 | 端末への保存の規則で、モデルの外にある。画面のテストで確かめる |
| 5.4, 5.5 | 演出の強さは決めた式そのもので、条件が式の言い換えになる。`effectFor` のテストで確かめる |

`handle` の出力のうち `motions` と、`merges`、`spawned` のマスの番号は、演出のための情報なので、モデルにない。`motions` のとおりにタイルを動かすと操作後の盤になることを、Python のテストで確かめる。

## Testing Strategy

### Test Interfaces

| Interface | Contract | Status | Fixed value | Calls | Requirements |
|-----------|----------|--------|-------------|-------|--------------|
| `dopa2048_rules.handle` | 「dopa2048_rules.py」 | New | `state` は `board` が 16 個の 3、`score` と `best` が -1。`changed` は true、`over` と `made2048` は false、残りは空の配列 | — | 2.1, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 3.2, 3.3, 3.4, 4.1, 4.3, 4.4 |
| `startApp` | 「runtime.js と app.js」 | New | passes on `mountGame` | `dopa2048_rules.handle`, `mountGame` | 1.3, 1.4, 1.5, 1.6, 3.5, 6.3, 6.6 |
| `mountGame` | 「engine.js と game-screen.js」。遊ぶ画面の部品 | New | passes on `dopa2048_rules.handle`（`first` の盤とスコアを文字で並べるだけ） | `dopa2048_rules.handle`, `effectFor` | 1.2, 2.2, 2.3, 2.4, 2.5, 2.6, 2.9, 2.11, 3.1, 3.4, 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8, 4.9, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6, 5.7, 6.1, 6.2, 6.4, 6.5 |
| `effectFor` | 「effects.js」。画面の計算の関数 | New | すべての項目が -1 | — | 5.4, 5.5 |
| `build_site.main` | 「build_site.py と pages.yml」 | New | 何も書かず、`SKELETON build` と出力して 3 を返す | — | 1.1 |

中身を実装する前の、決まった値を返すだけの段階（骨組み）では、`mountGame` は、`first` を表示するときに `effectFor(4)` の `particles` も文字で表示し、つながりを見えるようにする。

### Test Boundaries

| Boundary | Real check | Fake | Requirements |
|----------|------------|------|--------------|
| ネットワーク（`deps.fetchParts` と、ブラウザーによるファイルの取得） | `game.spec.js` の、開く、MicroPython の取得に失敗する、JavaScript の取得に失敗する 3 件と、本物のブラウザーで見た目と演出を測る 2 件（B-1、B-2、B-3、B-5、B-6） | npm のファイルから用意した本物の MicroPython とルールを返す関数、失敗する関数、テストが合図するまで終わらない関数 | 1.1, 1.3, 1.4, 1.5, 1.6 |
| 端末への書き込み（`storage`） | `game.spec.js` の、開き直しても残る 1 件（B-4） | 中身を変数に持つ保存先と、必ず失敗する保存先 | 3.4, 3.5, 6.3, 6.5, 6.6 |
| 時計（`clock`） | なし。待つ時間を渡すだけなので | 進める時間をテストが決める時計 | 2.5, 2.6, 2.9, 4.1, 4.3, 5.4, 5.5 |
| 時計（`index.html` のスクリプトの `setTimeout`） | なし。同上 | Playwright の時計の機能。B-3 で使う | 1.4 |
| ファイルへの書き込み（`build_site.main` の `--out`） | `test_build_site.py` の、一時フォルダーに組み立てる 3 件まで（S-1、S-2） | 一時フォルダーに作った小さなリポジトリ。中の処理は本物のまま | 1.1 |

- テスト以外のコードは、別のプロセスを起動しない。モデルとの比較テスト（M-1、M-2）だけが、Lean のプログラムと Node.js を別のプロセスとして起動するので、このテストにも `boundary` の印を付ける。
- `random` は、外部の機能をテスト用に置き換えたものではなく、`mountGame` と `startApp` への入力である。テストは、値の列を渡してタイルの出るマスと数字を決める。
- jsdom にない機能（`AudioContext`、`matchMedia`、`<dialog>` の `showModal`）の代わりは、`tests/web/browser.js` にだけ置く。
- 画面のテストも、本物の MicroPython と本物のルールを使う。`mountGame` の `first` には、`handle` が受け取れるどの状態でも渡せるので、2048 の直前や終了の直前の盤から始められる。
- `test_build_site.py` のテストは、本物のファイルを書くので、すべてに `boundary` の印を付ける。

### Python のテスト（`dopa2048_rules.handle`）

| Item | What it verifies | Requirements |
|---|---|---|
| P-1 | 新しいゲームは 2 枚で、スコアは 0。渡したベストスコアが残る | 2.1, 3.2 |
| P-2 | 4 つの向きの移動と合体。`[2,2,2,0]` を左に動かすと `[4,2,0,0]`、右なら `[0,0,2,4]` になる。`[4,2,2,0]` は `[4,4,0,0]` で止まり、もう一度は合体しない | 2.5, 2.6, 2.7, 2.8 |
| P-3 | 新しいタイルのマスと数字が、乱数のとおりに決まる。空いているマスの数が 1 から 16 のそれぞれで、すべてのマスが選ばれうる | 2.9, 2.10 |
| P-4 | 動かない操作では、状態が同じまま返り、`changed` が偽になる | 2.11 |
| P-5 | スコアには合体してできた数字の合計が加わり、超えたときだけベストスコアが変わる | 3.3, 3.4 |
| P-6 | 2048 ができた操作でだけ `made2048` が真になる。すでに 2048 があるだけでは真にならない | 4.1 |
| P-7 | 空きがなく隣り合う同じ数字もない盤で `over` が真になり、縦か横に 1 組でもあれば偽になる。終わった盤は、どの向きでも変わらない | 4.3, 4.4 |
| P-8 | 作ったすべての盤で、`motions` のとおりにタイルを動かし、`merges` と `spawned` を加えると、操作後の盤になる。盤は乱数の種を決めて 1000 個作る | 2.5, 2.6, 2.9 |
| P-9 | 決められた形式や範囲に合わない入力で `ValueError` が起きる | 2.1, 2.5 |

### モデルとの比較テスト（`dopa2048_rules.handle`）

- **M-1 `new`** (2.1, 2.9, 2.10, 3.2): 乱数とベストスコアを 500 通り作り、結果をモデルと比べる。
- **M-2 `move`** (2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 3.3, 3.4, 4.1, 4.3, 4.4): 2000 個の盤と 4 つの向きで、盤、スコア、ベストスコア、`over`、`changed`、`made2048`、合体してできた数字の並びをモデルと比べる。
- どちらも、CPython と MicroPython のそれぞれで実行する。MicroPython は Node.js の上で動かす。
- 盤は 3 つの方法で作る。新しいゲームから続けた盤、2 の累乗を無作為に並べた盤、終了する直前の盤と 2048 ができる直前の盤である。動く、動かない、合体が 2 組以上、`over`、`made2048`、ベストスコアの更新のどれも起きたことを、テストの中で確かめる。
- 乱数の種は、毎回出力する。Lean か Node.js がなければ、テストは失敗する。

### 画面のテスト（jsdom）

| Item | Interface | What it verifies | Requirements |
|---|---|---|---|
| W-1 | `startApp` | 読み込みが終わるまで `loading`、終わると `playing` になり、タイルが 2 枚ある | 1.3, 1.6 |
| W-2 | `startApp` | 取得の失敗と、読み込んだルールのエラーのどちらでも `failed` になる。先に `failed` になっていれば、そのあとで読み込みが終わってもゲームを始めない | 1.4 |
| W-3 | `startApp` | 保存したベストスコアと効果音の設定で始まる。何もない、壊れている、読めないときは、0 とオンで始まる | 3.5, 6.3, 6.6 |
| W-4 | `mountGame` | 矢印と WASD の 8 つのキーがそれぞれの向きに動かす。修飾キーと同時なら動かない | 2.2 |
| W-5 | `mountGame` | マウスのドラッグとタッチのスワイプが、24 px 動いたところで、大きく動いた向きに 1 回だけ動かす | 1.2, 2.3, 2.4 |
| W-6 | `mountGame` | 操作のあとで時計を 120 ミリ秒進めると、タイルの位置と数字が結果と合う。スコアとベストスコアも合う。動かない操作では、表示も演出も変わらない | 2.5, 2.6, 2.9, 2.11, 3.1 |
| W-7 | `mountGame` | ベストスコアを超えたときに保存する。ほかのタブがより高い値を保存していれば、下げない。保存に失敗しても続けられる。この版で定義していない項目は残る | 3.4 |
| W-8 | `mountGame` | 2048 ができると達成の表示が出て、その間も動かせ、2 秒で消える | 4.1, 4.2 |
| W-9 | `mountGame` | 終了すると案内が出て、動かす操作を無視する。「もう一度遊ぶ」と「最初からやり直す」の両方で、確認なしに新しいゲームになる | 4.3, 4.4, 4.5, 4.9 |
| W-10 | `mountGame` | 途中では確認の画面が出る。「続ける」と Esc で元のまま、「やり直す」で新しいゲームになる。開いている間は動かせない | 4.5, 4.6, 4.7, 4.8 |
| W-11 | `effectFor` | 4 から 131072 までのどの隣り合う 2 つの数字でも、大きいほうが、粒、光、距離、長さのすべてで大きい。揺れは 512 から始まる | 5.4, 5.5 |
| W-12 | `mountGame` | 合体したマスに、`effectFor` のとおりの数の粒が出て、時間がたつと消える。512 で揺れ、256 では揺れない。「動きを減らす」設定では揺れない | 5.4, 5.5, 5.6 |
| W-13 | `mountGame` | オンなら合体で音が 1 つ鳴り、合体のない操作では鳴らない。オフなら鳴らない。音の機能がなくても続けられる | 6.1, 6.2 |
| W-14 | `mountGame` | 切り替えボタンが、途中、確認中、終了後のどれでも表示されている。途中と終了後に押すと、表示と保存した設定が変わる | 6.4, 6.5 |
| W-15 | `mountGame` | 名前が見出しにあり、画面の文字が「画面の文字と役割」の表と合う | 5.1, 5.7 |
| W-16 | `mountGame` | 移動の途中で次の操作をすると、前の合体と新しいタイルがすぐに表示され、次の操作の結果も正しく出る。前の演出は 1 回だけ出る。最後の移動が終わると、画面の盤が状態と同じになる | 2.5, 2.6, 2.9 |

### ブラウザーのテスト（Playwright、印は `boundary`）

`dist/` を本物の HTTP で配信し、Chromium で確かめる。

| Item | Interface | What it verifies | Requirements |
|---|---|---|---|
| B-1 | `startApp` | PC の画面の大きさではキーとドラッグで、スマートフォンの画面の大きさではスワイプで遊べる。どちらの大きさでも、確認の画面と効果音のボタンの位置が重ならず、「続ける」で盤が残り、「やり直す」でスコアが 0 になる。配信元以外と通信しない。配信物を圧縮した合計が 400 KB 以下 | 1.1, 1.2, 1.6, 2.2, 2.3, 2.4, 4.6, 4.7, 4.8, 6.4 |
| B-2 | `startApp` | MicroPython の取得で通信が切れたときと、ルールのファイルの応答の状態が 500 のときのどちらでも、案内が出る。取得できるようにしてからボタンを押すと遊べる。500 のときは、そのファイルの URL と 500 の両方を含む 1 件の理由が `console.error` に出る | 1.4, 1.5 |
| B-3 | `startApp` | JavaScript のファイルの 1 つについて、取得に失敗したときと、応答が返らないまま 60 秒たったときのどちらでも案内が出る。60 秒は、Playwright の時計の機能で進める | 1.3, 1.4 |
| B-4 | `startApp` | 開き直しても、ベストスコアと効果音の設定が残る | 3.5, 6.6 |
| B-5 | `mountGame` | 360×640、667×375、1280×720 の画面と、最小の画面の 320×400、480×320、568×232、その近くの 512×384、640×280 で、スコアとベストスコアを 7 桁にして確かめる。2 から 131072 までのタイルの数字がはみ出さず、タイルの左右の端まで 2 px 以上空き、16 px 以上で、明るさの比が 4.5 以上。ページ全体がスクロールせずに収まる。背景と各タイルの色が表のとおり。盤を出すときは、配信された `game-screen.js` をページの中で読み込み、2 から 131072 までの 17 種類を 2 枚の盤に分けて並べ、それぞれを `first` として `mountGame` に渡す | 1.2, 5.2, 5.3 |
| B-6 | `mountGame` | 前の表示や揺れの途中で次が始まると、アニメーションが最初からやり直される。達成の表示では、1 回目の約 1.5 秒後に 2 回目の 2048 を作る。2 回目のアニメーションの経過時間が 0 の近くから始まり、1 回目から 2 秒を過ぎても文字が不透明のまま見え、2 回目から 2 秒で消える。揺れでは、1 回目が終わる直前に 2 回目を始める。どちらでも、2 回目を始める直前に、1 回目のアニメーションがまだ動いていることを確かめる。そのために、操作の時刻はページの中で決めるか、`mountGame` に渡す `clock` で制御する。揺れの 2 回目の経過時間も 0 の近くから始まり、長さが 2 回目の数字の `shakeMs` と同じになる。要素の文字やクラスの有無だけでなく、`getAnimations()` の `currentTime` と、計算された `opacity` を調べる | 4.1, 5.5 |

### 組み立てのテスト（`build_site.main`）

- **S-1** (1.1): 一時フォルダーに組み立てると、`index.html`、`THIRD_PARTY.txt`、`app-…/` ができ、`{{APP}}` と `{{STYLE}}` が残らず、必要なファイルがそろう。同じ入力で 2 回行うと、フォルダーは同じ名前になる。JavaScript、Python、MicroPython のどれかのファイルを 1 文字変えると名前が変わり、`style.css` を変えると `index.html` の内容が変わる。
- **S-2** (1.1): 足りないファイルがあるときと、出力先に関係のないファイルがあるときは、1 を返し、何も消さない。

### 人が確かめること

開発環境には、スマートフォンの実機と Safari がない。次の項目は、公開したあとにユーザーが確かめる。結果は `tasks.md` の `## Release` に書く。

- 公開した URL を、PC とスマートフォンの両方でログインせずに開ける (1.1, 1.2)。
- スマートフォンを縦向きと横向きのどちらにしても、盤の全体が見え、数字がタイルからはみ出さずに読める (1.2, 5.3)。
- スマートフォンで、閲覧データのない状態から開き、遊べるようになるまでの秒数を時計で測る。5 秒以内を目安とする (1.3, 1.6)。
- iPhone の Safari で 10 分以上続けて遊び、ページが勝手に読み込み直されたり止まったりしない (1.2)。
- iPhone で、消音の設定を切った状態で合体すると音が鳴る (6.1)。

目安に届かないときは、結果を課題に書き、直し方を改めて決める。

## Security Considerations
- 個人の情報は扱わず、外部へ何も送らない。
- 画面の数字と文字は `textContent` で入れ、保存データを HTML として扱わない。
- 開発用のパッケージのうち StrykerJS が使う `minimatch` と `qs` に、重大度が「中」と評価された既知の問題がある。開発中にしか使わず、配信物には入らない。

## Performance & Scalability
- 配信物の合計は、圧縮した状態で 400 KB 以下にする。B-1 で確かめる。
- 1 回の操作でのルールの計算は、画面の更新の間隔 (約 16 ミリ秒) より十分に短い。MicroPython で JSON の変換だけを 2 万回行って測ったところ、1 回あたり 0.1 ミリ秒未満だった。
- アニメーションには `transform` と `opacity` を使い、配置の計算をやり直さない。
