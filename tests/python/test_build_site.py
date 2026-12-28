"""配信するファイルの組み立てのテスト。一時フォルダーに小さなリポジトリを作り、本物のファイルを書く。"""

import subprocess
import sys
from pathlib import Path

import build_site
import pytest

pytestmark = pytest.mark.boundary

RUNTIME = "node_modules/@micropython/micropython-webassembly-pyscript"
SOURCES = {
    "web/index.html": '<style>{{STYLE}}</style><script src="{{APP}}/main.js"></script>',
    "web/style.css": "body { color: #fff }",
    "web/THIRD_PARTY.txt": "MicroPython",
    "web/js/main.js": 'import "./app.js";',
    "web/js/app.js": "// app",
    "rules/dopa2048_rules.py": "# rules",
    f"{RUNTIME}/micropython.mjs": "// mjs",
    f"{RUNTIME}/micropython.wasm": "wasm",
}


def make_repository(root: Path) -> None:
    for name, text in SOURCES.items():
        (root / name).parent.mkdir(parents=True, exist_ok=True)
        (root / name).write_text(text)


def contents(folder: Path) -> dict[str, str]:
    files = [path for path in folder.rglob("*") if path.is_file()]
    return {path.relative_to(folder).as_posix(): path.read_text() for path in files}


def build(root: Path) -> dict[str, str]:
    """組み立てて、できたファイルの名前と内容を返す。"""
    assert build_site.main(["--root", str(root)]) == 0
    return contents(root / "dist")


def app_folder(files: dict[str, str]) -> str:
    [name] = {name.split("/")[0] for name in files if "/" in name}
    return name


# S-1


def test_build_collects_every_file_and_repeats_the_same_result(tmp_path):
    make_repository(tmp_path)
    files = build(tmp_path)
    app = app_folder(files)
    assert app.startswith("app-")
    assert len(app) == len("app-") + 12
    assert files == {
        "index.html": f'<style>body {{ color: #fff }}</style><script src="{app}/main.js"></script>',
        "THIRD_PARTY.txt": "MicroPython",
        f"{app}/main.js": 'import "./app.js";',
        f"{app}/app.js": "// app",
        f"{app}/rules/dopa2048_rules.py": "# rules",
        f"{app}/runtime/micropython.mjs": "// mjs",
        f"{app}/runtime/micropython.wasm": "wasm",
    }
    assert build(tmp_path) == files

    other = tmp_path / "deep/other"
    assert build_site.main(["--root", str(tmp_path), "--out", str(other)]) == 0
    assert contents(other) == files


def test_changed_file_changes_the_result(tmp_path):
    make_repository(tmp_path)
    names = [app_folder(build(tmp_path))]
    for changed in [
        "web/js/app.js",
        "rules/dopa2048_rules.py",
        f"{RUNTIME}/micropython.mjs",
        f"{RUNTIME}/micropython.wasm",
    ]:
        (tmp_path / changed).write_text(SOURCES[changed] + "2")
        names.append(app_folder(build(tmp_path)))
    # 前回のフォルダーは残らず、名前は毎回変わる
    assert len(set(names)) == 5

    before = build(tmp_path)["index.html"]
    (tmp_path / "web/style.css").write_text("body { color: #000 }")
    assert build(tmp_path)["index.html"] == before.replace("#fff", "#000")


# S-2


def test_build_stops_without_touching_anything(tmp_path, capsys):
    make_repository(tmp_path)
    before = build(tmp_path)
    out = tmp_path / "dist"

    # main.js から読み込む JavaScript は、web/js にあるものをすべて集めるので、名前では調べない
    for missing, text in SOURCES.items():
        if missing == "web/js/app.js":
            continue
        (tmp_path / missing).unlink()
        assert build_site.main(["--root", str(tmp_path)]) == 1
        assert missing in capsys.readouterr().err
        assert contents(out) == before
        (tmp_path / missing).write_text(text)

    for foreign in ["notes.txt", "app-notes.txt", "photos/me.png"]:
        (out / foreign).parent.mkdir(exist_ok=True)
        (out / foreign).write_text("mine")
        assert build_site.main(["--root", str(tmp_path)]) == 1
        assert str(out) in capsys.readouterr().err
        assert contents(out) == before | {foreign: "mine"}
        (out / foreign).unlink()
        if "/" in foreign:
            (out / foreign).parent.rmdir()
    assert build(tmp_path) == before


def test_build_refuses_an_output_that_is_a_file(tmp_path, capsys):
    make_repository(tmp_path)
    out = tmp_path / "dist"
    out.write_text("mine")
    assert build_site.main(["--root", str(tmp_path)]) == 1
    assert str(out) in capsys.readouterr().err
    assert out.read_text() == "mine"


def test_folder_name_changes_with_same_length_content_and_with_file_names(tmp_path):
    make_repository(tmp_path)
    script = tmp_path / "web/js/app.js"
    names = [app_folder(build(tmp_path))]
    script.write_text("// APP")
    names.append(app_folder(build(tmp_path)))
    script.rename(script.with_name("apq.js"))
    names.append(app_folder(build(tmp_path)))
    assert len(set(names)) == 3


def test_command_line_reports_the_result_as_the_exit_code(tmp_path):
    make_repository(tmp_path)
    command = [sys.executable, build_site.__file__, "--root", str(tmp_path)]
    assert subprocess.run(command, check=False, timeout=60).returncode == 0
    assert (tmp_path / "dist/index.html").is_file()
    (tmp_path / "web/js/main.js").unlink()
    failed = subprocess.run(command, check=False, timeout=60, capture_output=True)
    assert failed.returncode == 1
