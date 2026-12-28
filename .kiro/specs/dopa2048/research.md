# Research & Design Decisions

## Summary
- **Feature**: `dopa2048`
- **Discovery Scope**: Discovery (pre-requirements)
- **Key Findings**:
  - ブラウザーの中で Python を動かす Pyodide は、2026 年 11 月に安定版が出ており、保守が続いている。
  - 最初のダウンロードは、圧縮した状態で約 6.3 MB になる。スマートフォンでの起動時間を測った情報は見つからなかった。
  - GitHub Pages は、公開リポジトリなら無料で使え、Pyodide を動かすページも公開できる。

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
- **Implications**: 要件 2、3、4 のルールの根拠になる。元の 2048 では、2048 のタイルができるとゲームが一度止まるが、dopa2048 では止めない（Q-05）。元の 2048 にある続きから遊ぶ機能も付けない（Q-08）。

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

## Risks & Mitigations
- スマートフォンで起動が遅い — 設計の段階で、実機での起動時間を測り、読み込むファイルを減らす方法を検討する
- iPhone の Safari でメモリーが足りなくなる — 実機で長く遊ぶ確認を行う
- 読み込みが途中で失敗する — 案内と「もう一度読み込む」ボタンを出す（Q-13）

## References
- [2048 の元のプログラム](https://github.com/gabrielecirulli/2048) — 基本ルールの確認
- [Pyodide](https://github.com/pyodide/pyodide) — ブラウザーの中で動く Python
- [GitHub Pages の文書](https://github.com/github/docs/tree/main/content/pages/getting-started-with-github-pages) — 公開の条件と制限
