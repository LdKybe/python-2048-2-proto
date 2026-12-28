"""dopa2048 のルール。

入口は `handle` だけで、JSON の文字列を受け取り、JSON の文字列を返す。状態は中に持たない。
CPython と MicroPython の両方で動く。
"""

import json

CELLS = 16
# 1 から 16 までのどの数でも割り切れるので、空いているマスがいくつでも、均等に選べる
CELL_DRAWS = 720720
VALUE_DRAWS = 10

# 動かす向きごとの、4 マスずつの列。動かす先の端に近いマスから順に並べる
LINES = {
    "left": [[row * 4 + i for i in (0, 1, 2, 3)] for row in range(4)],
    "right": [[row * 4 + i for i in (3, 2, 1, 0)] for row in range(4)],
    "up": [[i * 4 + column for i in (0, 1, 2, 3)] for column in range(4)],
    "down": [[i * 4 + column for i in (3, 2, 1, 0)] for column in range(4)],
}


def handle(request: str) -> str:
    """1 件の要求を処理し、次の状態と、画面に必要な情報を返す。

    決められた形式や範囲に合わない要求では、`ValueError` を起こす。
    """
    return json.dumps(_answer(json.loads(request)))


def _answer(request: object) -> dict:
    op = _field(request, "op")
    if op == "new":
        return _new_game(request)
    if op == "move":
        return _move(request)
    raise ValueError(f"unknown op: {op}")


def _new_game(request: object) -> dict:
    best = _natural(_field(request, "best"))
    draws = _field(request, "draws")
    if not isinstance(draws, list) or len(draws) != 2:
        raise ValueError("draws must be a list of 2")
    board = [0] * CELLS
    spawned = []
    for draw in [_checked_draw(draw) for draw in draws]:
        board, tile = _spawn(board, draw)
        spawned.append(tile)
    return {
        "state": {"board": board, "score": 0, "best": best},
        "over": False,
        "changed": True,
        "made2048": False,
        "motions": [],
        "merges": [],
        "spawned": spawned,
    }


def _move(request: object) -> dict:
    state = _checked_state(_field(request, "state"))
    lines = _checked_lines(_field(request, "dir"))
    draw = _checked_draw(_field(request, "draw"))
    moved, motions, merges = _slide(state["board"], lines)
    changed = moved != state["board"]
    spawned = []
    if changed:
        board, tile = _spawn(moved, draw)
        spawned.append(tile)
        score = state["score"] + sum(merge["value"] for merge in merges)
        state = {"board": board, "score": score, "best": max(state["best"], score)}
    return {
        "state": state,
        "over": _is_over(state["board"]),
        "changed": changed,
        "made2048": any(merge["value"] == 2048 for merge in merges),
        "motions": motions if changed else [],
        "merges": merges,
        "spawned": spawned,
    }


def _slide(board: list[int], lines: list[list[int]]) -> tuple[list[int], list[dict], list[dict]]:
    """動かして合体させた盤、各タイルの行き先、合体してできたタイル。"""
    moved = [0] * CELLS
    motions = []
    merges = []
    for line in lines:
        for i, group in enumerate(_groups(board, line)):
            to = line[i]
            merged = len(group) == 2
            moved[to] = sum(board[cell] for cell in group)
            motions += [{"from": cell, "to": to, "merged": merged} for cell in group]
            if merged:
                merges.append({"cell": to, "value": moved[to]})
    return moved, motions, merges


def _is_over(board: list[int]) -> bool:
    """どの列も、空いているマスがなく、合体する組もない。"""
    return all(len(_groups(board, line)) == 4 for line in LINES["left"] + LINES["up"])


def _groups(board: list[int], line: list[int]) -> list[list[int]]:
    """1 列のタイルのマスを、端に近い順に、動いたあとの 1 マスごとにまとめる。合体する 2 枚は同じ組にする。"""
    groups = []
    for cell in line:
        if board[cell] == 0:
            continue
        if groups and len(groups[-1]) == 1 and board[groups[-1][0]] == board[cell]:
            groups[-1].append(cell)
        else:
            groups.append([cell])
    return groups


def _spawn(board: list[int], draw: tuple[int, int]) -> tuple[list[int], dict]:
    """空いているマスの 1 つにタイルを置いた盤と、置いたタイル。"""
    cell_draw, value_draw = draw
    empty = [cell for cell in range(CELLS) if board[cell] == 0]
    cell = empty[cell_draw % len(empty)]
    value = 4 if value_draw == 0 else 2
    return board[:cell] + [value] + board[cell + 1 :], {"cell": cell, "value": value}


# 入力の検査


def _field(record: object, name: str) -> object:
    if not isinstance(record, dict) or name not in record:
        raise ValueError(f"missing: {name}")
    return record[name]


def _natural(value: object) -> int:
    # 真偽値は int の一種なので、isinstance では断れない
    if type(value) is not int or value < 0:
        raise ValueError(f"not a natural number: {value}")
    return value


def _below(value: object, limit: int) -> int:
    if _natural(value) >= limit:
        raise ValueError(f"must be below {limit}: {value}")
    return value


def _checked_draw(draw: object) -> tuple[int, int]:
    return _below(_field(draw, "cell"), CELL_DRAWS), _below(_field(draw, "value"), VALUE_DRAWS)


def _checked_state(state: object) -> dict:
    board = _field(state, "board")
    if not isinstance(board, list) or len(board) != CELLS:
        raise ValueError(f"board must be a list of {CELLS}")
    return {
        "board": [_natural(value) for value in board],
        "score": _natural(_field(state, "score")),
        "best": _natural(_field(state, "best")),
    }


def _checked_lines(direction: object) -> list[list[int]]:
    if not isinstance(direction, str) or direction not in LINES:
        raise ValueError(f"unknown dir: {direction}")
    return LINES[direction]
