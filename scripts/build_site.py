"""配信するファイルを組み立てる。

できるものは、`index.html`、`THIRD_PARTY.txt`、残りを入れた `app-<内容から計算した 12 文字>/`。
内容が変わるとフォルダーの名前も変わるので、ブラウザーに残った古いファイルとは混ざらない。
"""

import argparse
import hashlib
import shutil
import sys
from pathlib import Path

RUNTIME = "node_modules/@micropython/micropython-webassembly-pyscript"
PAGE = "web/index.html"
STYLE = "web/style.css"
NOTICE = "web/THIRD_PARTY.txt"
# フォルダーに入れるファイル。左は配信物での名前、右はリポジトリでの場所。js/ のほかのファイルも入る
APP = {
    "main.js": "web/js/main.js",
    "rules/dopa2048_rules.py": "rules/dopa2048_rules.py",
    "runtime/micropython.mjs": f"{RUNTIME}/micropython.mjs",
    "runtime/micropython.wasm": f"{RUNTIME}/micropython.wasm",
}


def main(argv: list[str]) -> int:
    root, out = _options(argv)
    missing = [name for name in [PAGE, STYLE, NOTICE, *APP.values()] if not (root / name).is_file()]
    if missing:
        print(f"ファイルがありません: {', '.join(missing)}", file=sys.stderr)
        return 1
    if out.exists() and not (out.is_dir() and all(_is_ours(entry) for entry in out.iterdir())):
        print(f"関係のないファイルがあるので、中止しました: {out}", file=sys.stderr)
        return 1
    if out.exists():
        shutil.rmtree(out)
    _write(root, out)
    return 0


def _options(argv: list[str]) -> tuple[Path, Path]:
    """リポジトリの場所と、出力先。"""
    parser = argparse.ArgumentParser(description="配信するファイルを組み立てる。")
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    parser.add_argument("--out", type=Path, help="出力先。既定値は、リポジトリの dist")
    options = parser.parse_args(argv)
    return options.root, options.out or options.root / "dist"


def _is_ours(entry: Path) -> bool:
    """前回の組み立てでできたものか。"""
    if entry.is_dir():
        return entry.name.startswith("app-")
    return entry.name in ("index.html", "THIRD_PARTY.txt")


def _write(root: Path, out: Path) -> None:
    scripts = {path.name: path for path in (root / "web/js").glob("*.js")}
    sources = scripts | {name: root / place for name, place in APP.items()}
    files = {name: sources[name].read_bytes() for name in sorted(sources)}
    app = f"app-{_digest(files)}"
    for name, data in files.items():
        (out / app / name).parent.mkdir(parents=True, exist_ok=True)
        (out / app / name).write_bytes(data)
    page = (root / PAGE).read_text(encoding="utf-8")
    style = (root / STYLE).read_text(encoding="utf-8")
    page = page.replace("{{APP}}", app).replace("{{STYLE}}", style)
    (out / "index.html").write_text(page, encoding="utf-8")
    shutil.copyfile(root / NOTICE, out / "THIRD_PARTY.txt")


def _digest(files: dict[str, bytes]) -> str:
    total = hashlib.sha256()
    for name, data in files.items():
        total.update(f"{name}\0{len(data)}\0".encode())
        total.update(data)
    return total.hexdigest()[:12]


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
