"""dopa2048 のルール。

入口は `handle` だけで、JSON の文字列を受け取り、JSON の文字列を返す。状態は中に持たない。
CPython と MicroPython の両方で動く。
"""

import json

CELLS = 16
# 1 から 16 までのどの数でも割り切れるので、空いているマスがいくつでも、均等に選べる
CELL_DRAWS = 720720
VALUE_DRAWS = 10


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
        return _move()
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


def _move() -> dict:
    return {
        "state": {"board": [3] * CELLS, "score": -1, "best": -1},
        "over": False,
        "changed": True,
        "made2048": False,
        "motions": [],
        "merges": [],
        "spawned": [],
    }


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
