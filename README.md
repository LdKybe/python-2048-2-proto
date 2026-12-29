# dopa2048

ブラウザーで遊べる 2048。ゲームのルールは Python で書き、ブラウザーの中の MicroPython で動かす。

## 遊び方

タイルを上下左右に動かし、同じ数字を合体させて大きくする。2048 ができたあとも続けられる。どの方向にも動かせなくなったら終わり。

- PC: 矢印キーか W・A・S・D キーを押す。マウスでドラッグしてもよい。
- スマートフォン: 盤の上でも外でも、画面を動かしたい方向へスワイプする。
- 「効果音」で音のオンとオフを、「最初からやり直す」で新しいゲームを選べる。
- ベストスコアと効果音の設定は、遊んでいるブラウザーに残る。途中の盤は残らない。

## 公開

GitHub Pages で公開する。最初に 1 度だけ、リポジトリの管理者が次の設定をする。

1. GitHub のリポジトリで、Settings の Pages を開く。
2. 「Build and deployment」の「Source」で「GitHub Actions」を選ぶ。

そのあとは、既定のブランチに変更が入るたびに、[`.github/workflows/pages.yml`](.github/workflows/pages.yml) がテスト、組み立て、公開を順に行う。テストが失敗したら公開しない。Actions の画面で「pages」の「Run workflow」を押し、既定のブランチを選んでも公開できる。

Lean とブラウザーを使うテストは、ここでは動かない。既定のブランチに変更を入れる前に、下の「コマンド」のテストをすべて実行する。

## 開発の準備

次のものを使う。

| 道具 | バージョン | 用途 |
|---|---|---|
| [uv](https://docs.astral.sh/uv/) | 最新版 | Python 3.13 と、Python の開発用パッケージの用意 |
| Node.js | 22.22.2 以降の 22 系 | JavaScript のテストと検査 |
| Lean | `lean/lean-toolchain` に書いたもの | ルールの証明と、Python との比較テスト |
| Chromium | Playwright に合うもの | ブラウザーのテスト |

### Python と JavaScript

```bash
uv sync
npm ci
```

### Lean

[elan](https://github.com/leanprover/elan) を入れると、`lean/` で `lake build` を実行したときに、決められたバージョンの Lean が入る。約 3 GB の空きが要る。

```bash
curl -sSfL https://elan.lean-lang.org/elan-init.sh | sh -s -- -y --default-toolchain none
export PATH="$HOME/.elan/bin:$PATH"
(cd lean && lake build)
```

Lean の公式の配布元に接続できない環境では、GitHub の配布物を `elan` の置き場所に展開する。次は、Linux (x86_64) の例である。

```bash
work=$(mktemp -d)
curl -sSfL -o "$work/elan.tar.gz" https://github.com/leanprover/elan/releases/download/v4.1.2/elan-x86_64-unknown-linux-gnu.tar.gz
tar -xzf "$work/elan.tar.gz" -C "$work"
"$work/elan-init" -y --no-modify-path --default-toolchain none
export PATH="$HOME/.elan/bin:$PATH"

toolchain="$HOME/.elan/toolchains/leanprover--lean4---v4.37.1"
mkdir -p "$toolchain"
curl -sSfL -o "$work/lean.tar.zst" https://github.com/leanprover/lean4/releases/download/v4.37.1/lean-4.37.1-linux.tar.zst
tar --zstd -xf "$work/lean.tar.zst" --strip-components=1 -C "$toolchain"
(cd lean && lake build)
```

`tar --zstd` には `zstd` が要る。Ubuntu や Debian では `apt-get install zstd` で入れる。

### ブラウザー

```bash
npx playwright install chromium
```

環境変数 `PLAYWRIGHT_BROWSERS_PATH` で、すでにあるブラウザーを使っている環境では、この手順は要らない。

## コマンド

| コマンド | 内容 |
|---|---|
| `uv run python scripts/build_site.py` | 配信するファイルを `dist/` に組み立てる |
| `uv run python -m http.server 4173 -d dist` | 組み立てたものを <http://localhost:4173/> で遊ぶ |
| `uv run pytest` | Python のテスト。比較テストには Lean と Node.js が要る |
| `uv run pytest -m "not boundary"` | Lean と Node.js がなくても動く Python のテストだけを実行する |
| `uv run ruff check` | Python の検査。関数の大きさも調べる |
| `npm test` | JavaScript のテスト |
| `npm run coverage` | JavaScript のテストで、実行された行の割合を測る |
| `npm run mutation` | JavaScript のミューテーションテスト。結果は `reports/mutation/mutation.json` に残る |
| `npm run lint` | JavaScript の検査と型の検査。関数の大きさも調べる |
| `npm run test:browser` | ブラウザーのテスト。組み立てと配信も自動で行う |
