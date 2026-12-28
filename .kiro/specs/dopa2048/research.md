# Research & Design Decisions

## Summary
- **Feature**: `dopa2048`
- **Discovery Scope**: New Feature。要件の前の調査に、設計の調査を加えた
- **Key Findings**:
  - ブラウザーの中で Python を動かす Pyodide は、2026 年 11 月に安定版が出ており、保守が続いている。
  - 最初のダウンロードは、圧縮した状態で約 6.3 MB になる。スマートフォンでの起動時間を測った情報は見つからなかった。
  - GitHub Pages は、公開リポジトリなら無料で使え、Pyodide を動かすページも公開できる。
  - 設計での追加の調査で、MicroPython なら読み込む量が約 0.23 MB で済み、開始までの時間も Pyodide の 20 分の 1 ほどになると分かった。設計では MicroPython を選んだ。
  - ルールは Lean 4 のモデルにし、15 件の条件をすべて証明した。

よく知られた種類のゲームなので、似たシステムの広い調査はせず、質問の根拠になる事実だけを調べた。

## Research Log

### Similar Systems
- **Context**: 「元の 2048 と同じルール」が何を指すかを確かめる。
- **Sources Consulted**: https://github.com/gabrielecirulli/2048 の `js/game_manager.js`、`js/grid.js`、`LICENSE.txt`（official、2026-12-28 に確認）
- **Findings**:
  - 盤は 4×4 マスで、最初のタイルは 2 枚。最初のタイルも、あとから増えるタイルも、90% が 2、10% が 4。
  - 増える位置は、空いているマスから均等な確率で選ばれる。
  - 動かす先の端に近いタイルから順に処理する。合体してできたタイルは、同じ操作の中ではもう合体しない。
  - どのタイルも動かない操作では、タイルは増えない。
  - 合体してできた数字が、スコアに加わる。
  - 空いているマスがなく、隣り合う同じ数字もなくなると、終わる。
  - ライセンスは MIT。
- **Implications**: 要件 2、3、4 のルールの根拠になる。元の 2048 では、2048 のタイルができるとゲームが一度止まるが、dopa2048 では止めない（Q-05）。元の 2048 には、続きから遊ぶ機能があるが、これも付けない（Q-08）。

### Technology Options
- **Context**: Python をブラウザーの中で動かす方法と、最初の待ち時間を確かめる。
- **Sources Consulted**:
  - https://registry.npmjs.org/pyodide （official、2026-12-28 に確認）
  - https://github.com/pyodide/pyodide の `docs/usage/index.md`、`docs/project/roadmap.md`、`docs/usage/downloading-and-deploying.md`（official、2026-12-28 に確認）
- **Findings**:
  - 最新の安定版は 314.0.8（2026-11-13 公開）。ライセンスは MPL-2.0。
  - 必要なブラウザーは、Chrome 119、Firefox 124、Safari 17.4 以降。
  - 配布物を取得して測ると、本体、標準ライブラリ、起動用のプログラムは、gzip で圧縮して合計約 6.3 MB。
  - 公式の文書には、最初の読み込みは 6.4 MB、初期化は 4〜5 秒で、2 回目からはブラウザーに残ったデータで速くなるとある。測定した端末と時期は書かれていない。
  - 何も指定しないと、ページの表示と同じスレッド（処理を順に実行する単位）で動くため、長い計算の間は画面が反応しなくなる。
- **Implications**: 起動時間は、設計で実際のスマートフォンを使って測る必要がある。
- **Open items**:
  - 見つからなかったもの: スマートフォンでの起動時間の測定値
  - 調べていないもの: Pyodide 以外の、ブラウザーで動く Python（MicroPython、Brython など）の大きさと制約

### Viability Check
- **Context**: 選ばれた方法に、致命的な問題がないかを確かめる。
- **Sources Consulted**:
  - https://github.com/github/docs の `content/pages/getting-started-with-github-pages/`（official、2026-12-28 に確認）
  - https://caniuse.com/vibration （snippet only）
  - https://bugs.webkit.org/show_bug.cgi?id=304810 ほか、iPhone の Safari に関する報告の検索結果（snippet only）
- **Findings**:
  - 保守: 続いている。開発中の次の版も 2026-12-02 に出ている。
  - ライセンス: MPL-2.0 は、変更せずに使って配布する場合、ゲームのプログラムに同じライセンスを求めない。これは一般的な知識による。
  - 公開: GitHub Pages は、公開リポジトリなら無料のアカウントで使える。HTML、CSS、JavaScript のファイルを配信するサービスで、サイトの大きさは 1 GB まで、通信量の目安は月 100 GB。Pyodide の文書も、公開先の例に GitHub Pages を挙げている。
  - iPhone の Safari では、WebAssembly を使うページがメモリー不足で止まるという報告がある。Pyodide の最新版で起きるという報告は見つからなかった。
- **Implications**: 致命的な問題は見つからなかった。iPhone の実機での確認が必要になる。

### MicroPython と Pyodide の比較
- **Context**: スマートフォンでの待ち時間と、iPhone の Safari のメモリーについての心配を減らせるかを確かめる。
- **Sources Consulted**:
  - npm の `@micropython/micropython-webassembly-pyscript` 1.29.0-6（2026-08-24 公開、MIT）と `pyodide` 314.0.8 の配布物（official、2026-12-28 に取得して計測）
  - https://docs.pyscript.net/2026.2.1/user-guide/architecture/ （search summary only）
- **Findings**:
  - gzip で圧縮した大きさは、MicroPython が約 0.23 MB（`micropython.wasm` 198 KB、`micropython.mjs` 31 KB）、Pyodide が約 6.3 MB。
  - 開発環境の Chromium で、取得から最初の Python の実行までを 1 回ずつ測った。通信を制限したときの遅延は 150 ミリ秒とした。これは実機の値ではない。

    | 処理速度 | 通信 | MicroPython | Pyodide |
    |---|---|---|---|
    | 制限なし | 制限なし | 0.06 秒 | 2.2 秒 |
    | 4 分の 1 | 9 Mbps | 0.6 秒 | 13.3 秒 |
    | 6 分の 1 | 9 Mbps | 0.6 秒 | 15.6 秒 |
    | 6 分の 1 | 1.6 Mbps | 1.6 秒 | 43.8 秒 |

  - MicroPython には `typing` と `__future__` がない。`json` と、関数の引数や変数の型の注記は使える。Python のエラーは、JavaScript のエラーとして受け取れる。
  - Node.js と jsdom の上でも動く。取得先が間違っていると、読み込みの関数が失敗を返す。
  - 盤と同じ大きさの JSON を変換する呼び出しを 2 万回続けると、1 回あたり約 0.008 ミリ秒だった。
  - PyScript の文書は、通信の遅いスマートフォンには小さな MicroPython が向くと説明している（検索結果の要約だけで確認）。
- **Implications**: MicroPython を使う。CPython との違いは、同じ入力での比較テストで見つける。
- **Open items**: iPhone の Safari でのメモリーの使用量と、実機での開始までの時間は、この環境では測れない。公開したあとにユーザーが確かめる。

### テストの道具
- **Context**: 開発環境から pyodide.org や CDN に接続できないので、npm と PyPI だけで動くテストの組み合わせを確かめる。
- **Sources Consulted**: npm と PyPI の配布物。小さな試作で実行した（2026-12-28）。
- **Findings**:
  - Vitest 5.1.2、jsdom 31.3.0、StrykerJS 10.3.0、TypeScript 7.1.2 の組み合わせで、テスト、ミューテーションテスト、JSDoc の型の検査が動いた。
  - jsdom 31.3.0 には、`<dialog>` の `showModal`、`AudioContext`、`animate` がない。`matchMedia` はあるが、「動きを減らす」設定はテストの中で切り替える必要がある。
  - 開発環境の Playwright は 1.63.0 で、入っている Chromium と合う。タッチの操作も再現できた。
  - StrykerJS が使う `minimatch` と `qs` に、重大度が「中」と評価された既知の問題がある（`npm audit` の結果）。
- **Implications**: 道具のバージョンを固定する。画面のテストでも、本物の MicroPython とルールを動かす。

### 読み込みの失敗の見つけ方
- **Context**: 設計のレビューで、JavaScript の応答が返らないと、読み込み中の画面のまま終わらないと分かった。直し方を確かめる。
- **Sources Consulted**: 小さな試作を Chromium で実行した（2026-12-28）。
- **Findings**: `index.html` に書いたスクリプトで、`error` イベントを見張り、60 秒を数えた。ファイルが 404 のとき、実行中にエラーが起きたとき、`Promise` の失敗が、プログラムのどこでも処理されなかったときは、すぐに失敗の画面になった。応答が返らないときは、60 秒後に失敗の画面になった。正しく始まったときは、60 秒を過ぎても変わらなかった。
- **Implications**: 60 秒の計測と失敗の見張りは、`index.html` のスクリプトが受け持つ。CSS は `index.html` に入れ、取得を待つファイルを減らす。

### 効果音とブラウザーの制限
- **Context**: 最初の合体から音を鳴らせるかを確かめる。
- **Sources Consulted**: https://bugs.webkit.org/show_bug.cgi?id=149367 、https://bugs.webkit.org/show_bug.cgi?id=263627 、https://bugs.webkit.org/show_bug.cgi?id=291892 （どれも search summary only）
- **Findings**:
  - ブラウザーは、ユーザーの操作があるまで音を止めている。iPhone の Safari では、指を触れたときではなく、離したときの操作が必要だという報告がある。
  - 画面をほかのアプリから戻したあとに、音が止まったままになるという報告がある。
- **Implications**: 画面を押す、離す、キーを押すという操作のたびに、音の再開を試みる。スワイプは指を離す前に決まるので、最初の 1 回の音は、指を離したときに遅れて鳴ることがある。

### 高さの低い画面での配置
- **Context**: 最後の検証で、横向きの低い画面では数字が 16 px より小さくなり、「131072」がタイルからはみ出すと分かった。直せる範囲を、試作の CSS で確かめる。
- **Sources Consulted**: 実際の `index.html` と `style.css` に変更を加えたページを、Chromium で開いて測った（2026-12-28）。フォントは Inter、スコアは 1 桁と 7 桁の 2 通り
- **Findings**:
  - 「131072」を 16 px で表示すると、幅は約 60 px になる。左右に 2 px ずつ空けるには、盤の幅が約 294 px 要る。正方形の盤は、高さ 232 px の画面には入らない。
  - 盤の幅を 296 px に保って高さだけを縮めると、568×232 の画面でも、すべての数字が 16 px 以上でタイルに収まった。盤は 296×216 になり、終了の案内と確認の画面も収まった。
  - 幅 480 px の画面では、7 桁のスコアを横に並べると盤の幅が足りない。スコアを縦に並べ、余白を減らすと、盤の幅は 295 px になった。
  - 設計に書いた 3 つの最小の画面から、幅 1400 px、高さ 900 px までの 224 通りの大きさで、問題は 1 件もなかった。
- **Implications**: 低い画面では盤を横長にし、保証する最小の画面を 3 つ決める。

### GitHub Pages への公開
- **Context**: 自分で用意した手順で公開するときに要るものを確かめる。
- **Sources Consulted**: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages （search summary only。この環境からは docs.github.com に接続できない）
- **Findings**:
  - リポジトリの設定の Pages で、公開元に「GitHub Actions」を選ぶ必要がある。
  - 公開の処理には `pages: write` と `id-token: write` の権限と、`github-pages` という環境が要る。
  - Actions の最新版は、checkout v7.0.1、setup-node v7.2.0、setup-uv v10.4.2、configure-pages v6.0.0、upload-pages-artifact v5.0.1、deploy-pages v5.0.1（`git ls-remote` で確認）。
- **Implications**: 設定を変える操作は、権限を持つ人が行う。配信するときに `.wasm` のファイルが圧縮されるかは、公開したあとに確かめる。

### Lean のモデルと要件の照合
- **Context**: 条件が、対応する要件より強すぎず、弱すぎないことを確かめる。
- **Findings**:
  - `shift_keeps_total` (2.5, 2.6): 合体しても数字の合計は変わらない。要件の「2 倍の 1 枚」から導けるので、強すぎない。
  - `shift_packs` (2.5): 「盤の端かほかのタイルに当たるまで動かす」を、隙間がないこととして書いた。並び順は次の条件が受け持つ。
  - `slide_merges_once_from_edge` (2.5, 2.6, 2.7, 2.8): 並び順、同じ数字の 2 枚だけの合体、端に近い順、1 回だけの合体を 1 つにまとめた。結果が 1 通りに決まるので、弱くない。
  - `score_matches_board` (3.3): 加わるスコアが、盤にできたタイルと一致する。タイルが 2 の累乗であることを前提にする。この前提は `play_stays_valid` が保証する。
  - `moved_leaves_room` (2.9): タイルを置くマスがいつもあることを示す。要件が前提にしていることを確かめたもの。
  - `step_adds_one_tile` (2.9, 2.10): 増えるのは 1 枚で、置くマスは空いていて、数字は 2 か 4。
  - `step_refuses_or_grows` (2.9, 2.11): 動かない操作では何も変わらず、動いた操作では必ず 1 枚分だけ合計が増える。
  - `over_iff_stuck` (4.3): 要件の終了の判定が「どの向きにも動かせない」と同じ意味になる。はじめは、すべての盤について書いた。タイルのない盤では成り立たないので、「タイルが 1 枚以上ある盤」に絞った。ゲームの中でタイルがなくなることはないので、要件より弱くない。
  - `over_is_final` (4.4): 終了後の操作では、盤もスコアも変わらない。
  - `new_game_starts_right` (2.1, 3.2): 2 枚、スコア 0。最初から終了していることはない。
  - `play_stays_valid` (2.6, 3.4): 何回操作しても、タイルは 2 の累乗になる。操作が終わった時点で、スコアがベストスコアを超えていることはない。
  - `best_is_highest` (3.4): ベストスコアは、前のベストスコアと今のスコアの大きいほうになる。保存は条件に含めない。
  - `cells_are_equally_likely` (2.9): 乱数が均等なら、空いているマスも均等に選ばれる。乱数そのものの均等さは前提とする。
  - `four_is_one_in_ten` (2.10): 10 通りの乱数のうち、1 通りで 4、9 通りで 2 になる。
  - `new_2048_is_noticed` (4.1): 2048 のタイルが増えたのに見逃すことはない。逆の「枚数が増えないのに、2048 ができたと判定する」場合がないことは、条件にしない。1 回の操作で、2048 が 1 枚できると同時に、別の 2048 の 2 枚が 4096 になることがあり、そのときは枚数が増えなくても 2048 ができているためである。`made2048` が真になる場合は、モデルとの比較テストで確かめる。

## Architecture Pattern Evaluation

| Option | Description | Strengths | Risks / Limitations | Notes |
|--------|-------------|-----------|---------------------|-------|
| 状態を持つ画面と、状態を持たないルールに分ける | Python は計算だけを行い、画面が状態を 1 つ持つ | モデルと比べやすい。Python と JavaScript の間でやり取りするのは文字列だけ | 毎回、盤全体を渡す | 採用。盤は 16 個の数字なので小さい |
| Python が画面も動かす | Python から HTML を操作する | Python の割合が増える | Python と JavaScript の間の呼び出しが多く、画面のテストが難しい | 不採用 |
| ルールを別のスレッドで動かす | Web Worker の中で Python を動かす | 長い計算でも画面が止まらない | 仕組みが増える | 不採用。1 回の計算が十分に短い |

## Design Decisions
主な決定と理由は `design.md` の `## Design Decisions` にある。ここには、設計をまとめるときの検討を残す。

- **まとめたもの**: キー、ドラッグ、スワイプは、どれも「向き」を 1 つ出す入力として扱う。ドラッグとスワイプは、Pointer Events で同じ処理にする。
- **既存のものを使う部分**: Python の実行環境 (MicroPython)、確認の画面 (`<dialog>`)、効果音 (Web Audio)、保存 (localStorage)、公開 (GitHub Actions の公式の処理)。
- **自分で作る部分**: 画面と演出。ゲームの画面は小さく、画面用のライブラリを入れると、読み込む量と仕組みが増える。
- **作らないもの**: 開発用の配信プログラム、複数のルールへの対応、音量の調整、演出の強さの設定。どれも要件にない。
- **参考にしたスキル（AI エージェント用の手順書）**: なし。使えるスキルの中に、この画面のデザインに合うものはなかった。

## Risks & Mitigations
- スマートフォンで起動が遅い — 読み込む量の少ない MicroPython を使う。設計の段階では実機を使えなかったので、開始までの時間は公開したあとにユーザーが測る
- iPhone の Safari でメモリーが足りなくなる — プログラムの小さい MicroPython を使い、公開したあとに実機で 10 分以上遊んで確かめる
- MicroPython と CPython の動作が違う — 同じ入力を両方で実行し、Lean のモデルと比べる
- 公開元の設定に権限が要る — 手順を README.md と `tasks.md` の `## Release` に書き、ユーザーに頼む
- 読み込みが途中で失敗する — 案内と「もう一度読み込む」ボタンを出す（Q-13）

## References
- [2048 の元のプログラム](https://github.com/gabrielecirulli/2048) — 基本ルールの確認
- [Pyodide](https://github.com/pyodide/pyodide) — ブラウザーの中で動く Python
- [GitHub Pages の文書](https://github.com/github/docs/tree/main/content/pages/getting-started-with-github-pages) — 公開の条件と制限
- [MicroPython](https://github.com/micropython/micropython) — ブラウザーの中で動く小さな Python
- [npm の MicroPython](https://www.npmjs.com/package/@micropython/micropython-webassembly-pyscript) — 配信するファイルの取得元
