"""同じ要求を、Lean のモデル、CPython、MicroPython に渡す補助。

要求の形は、`dopa2048_rules.handle` に渡す JSON と同じ。Lean か Node.js がなければ、理由を示して
失敗する。テストは飛ばさない。
"""

import json
import shutil
import subprocess
from pathlib import Path

from dopa2048_rules import handle

ROOT = Path(__file__).resolve().parents[2]
LEAN = ROOT / "lean"
ORACLE = LEAN / ".lake/build/bin/dopa2048-oracle"
RUNNER = ROOT / "tests/python/micropython_runner.mjs"


def ask_model(requests: list[dict]) -> list[dict]:
    """モデルの結果。`comparable` と同じ形で返す。"""
    lake = _program("lake", Path.home() / ".elan/bin/lake", "Lean を README.md の手順で入れてください")
    _run([lake, "build", "dopa2048-oracle"], LEAN)
    answers = _run([str(ORACLE)], LEAN, "\n".join(_to_line(r) for r in requests)).splitlines()
    assert len(answers) == len(requests)
    return [_from_line(line) for line in answers]


def ask_cpython(requests: list[dict]) -> list[dict]:
    return [json.loads(handle(json.dumps(r))) for r in requests]


def ask_micropython(requests: list[dict]) -> list[dict]:
    node = _program("node", None, "Node.js 22 を入れてください")
    return json.loads(_run([node, str(RUNNER)], ROOT, json.dumps(requests)))


def comparable(result: dict) -> dict:
    """`handle` の結果のうち、モデルにもある部分。"""
    return {
        **{key: result[key] for key in ("state", "over", "changed", "made2048")},
        "merged": [merge["value"] for merge in result["merges"]],
    }


def _to_line(request: dict) -> str:
    if request["op"] == "new":
        draws = [n for draw in request["draws"] for n in (draw["cell"], draw["value"])]
        return " ".join(map(str, ["new", request["best"], *draws]))
    state, draw = request["state"], request["draw"]
    numbers = [state["score"], state["best"], draw["cell"], draw["value"], *state["board"]]
    return " ".join(map(str, ["step", request["dir"], *numbers]))


def _from_line(line: str) -> dict:
    before, after = line.split("|")
    score, best, over, changed, made, *board = map(int, before.split())
    return {
        "state": {"board": board, "score": score, "best": best},
        "over": over == 1,
        "changed": changed == 1,
        "made2048": made == 1,
        "merged": [int(value) for value in after.split()],
    }


def _program(name: str, other: Path | None, advice: str) -> str:
    found = shutil.which(name) or (str(other) if other and other.exists() else None)
    if found is None:
        raise RuntimeError(f"{name} が見つかりません。{advice}")
    return found


def _run(command: list[str], folder: Path, text: str = "") -> str:
    done = subprocess.run(
        command, cwd=folder, input=text, capture_output=True, text=True, check=False
    )
    if done.returncode != 0:
        raise RuntimeError(f"{command} が失敗しました。\n{done.stdout}\n{done.stderr}")
    return done.stdout
