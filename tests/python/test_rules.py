"""ルールの入口 `handle` のテスト。"""

import json
import random

import pytest
from dopa2048_rules import handle


def ask(request: object) -> dict:
    return json.loads(handle(json.dumps(request)))


def draw(cell: int = 0, value: int = 1) -> dict:
    return {"cell": cell, "value": value}


def new(*draws: dict, best: object = 0) -> dict:
    return {"op": "new", "best": best, "draws": list(draws)}


# どの盤でも、空いているマスのうち最後のマスが選ばれる乱数。テストは、ほかのマスを調べる
LAST = 720719


def move(board: list[int], direction: object = "left", *, score: object = 0, best: object = 0):
    state = {"board": board, "score": score, "best": best}
    return {"op": "move", "state": state, "dir": direction, "draw": draw(LAST)}


def rows(*lines: list[int]) -> list[int]:
    """上から順に行を並べた盤。足りない行は空ける。"""
    cells = [value for line in lines for value in line]
    return cells + [0] * (16 - len(cells))


def spawned_cells(result: dict) -> list[int]:
    return [tile["cell"] for tile in result["spawned"]]


# P-1


def test_new_game_has_two_tiles_and_keeps_best():
    result = ask(new(draw(5, 0), draw(0, 7), best=120))
    assert result == {
        "state": {"board": [2, 0, 0, 0, 0, 4] + [0] * 10, "score": 0, "best": 120},
        "over": False,
        "changed": True,
        "made2048": False,
        "motions": [],
        "merges": [],
        "spawned": [{"cell": 5, "value": 4}, {"cell": 0, "value": 2}],
    }


# P-2

ROW = slice(0, 4)
COLUMN = slice(0, 16, 4)
SLIDES = [
    ([2, 2, 2, 0], [4, 2, 0, 0]),
    ([4, 2, 2, 0], [4, 4, 0, 0]),
    ([2, 2, 2, 2], [4, 4, 0, 0]),
    ([2, 2, 4, 8], [4, 4, 8, 0]),
    ([0, 0, 0, 2], [2, 0, 0, 0]),
    ([2, 0, 0, 2], [4, 0, 0, 0]),
    ([2, 0, 4, 2], [2, 4, 2, 0]),
    ([8, 0, 0, 4], [8, 4, 0, 0]),
]


@pytest.mark.parametrize(("line", "expected"), SLIDES)
@pytest.mark.parametrize(
    ("direction", "place", "step"),
    [("left", ROW, 1), ("right", ROW, -1), ("up", COLUMN, 1), ("down", COLUMN, -1)],
)
def test_tiles_slide_to_the_edge_and_merge_once(line, expected, direction, place, step):
    """`line` と `expected` は、動かす先の端に近いマスから順に並べたもの。"""
    board = [0] * 16
    board[place] = line[::step]
    result = ask(move(board, direction))
    assert result["changed"] is True
    assert result["state"]["board"][place][::step] == expected


def test_every_line_moves_on_its_own():
    board = rows([2, 2, 0, 0], [0, 4, 0, 4], [0, 0, 0, 8], [16, 0, 0, 0])
    moved = ask(move(board))["state"]["board"]
    assert moved[:13] == rows([4, 0, 0, 0], [8, 0, 0, 0], [8, 0, 0, 0], [16, 0, 0, 0])[:13]


# P-3


def test_new_game_can_use_every_cell():
    first = [spawned_cells(ask(new(draw(i), draw(0)))) for i in range(16)]
    assert first == [[cell, 1 if cell == 0 else 0] for cell in range(16)]
    # 2 枚目は、1 枚目のマスを除いた 15 マスから選ぶ
    second = [spawned_cells(ask(new(draw(3), draw(i)))) for i in range(15)]
    assert second == [[3, cell] for cell in range(16) if cell != 3]


def test_new_game_wraps_the_largest_cell_draw():
    result = ask(new(draw(720719), draw(720719)))
    assert spawned_cells(result) == [15, 14]


def test_new_tile_is_four_only_for_value_zero():
    values = [
        [tile["value"] for tile in ask(new(draw(0, v), draw(0, v)))["spawned"]] for v in range(10)
    ]
    assert values == [[4, 4]] + [[2, 2]] * 9


def board_leaving(empty: int) -> list[int]:
    """左に動かすとタイルが 1 マスずつ詰まり、合体せずに、`empty` マスが空く盤。"""
    count = 16 - empty
    lengths = [4] * (count // 4) + ([count % 4] if count % 4 else [])
    if lengths[-1] == 4:
        lengths[-1:] = [3, 1]
    values = [2, 4, 8, 16]
    return rows(*[
        values if length == 4 else [0, *values[:length], *[0] * (3 - length)] for length in lengths
    ])


@pytest.mark.parametrize("empty", range(1, 16))
def test_move_can_put_the_new_tile_in_every_empty_cell(empty):
    chosen = []
    for cell in range(empty):
        result = ask({**move(board_leaving(empty)), "draw": draw(cell)})
        [tile] = result["spawned"] or [None]
        assert tile is not None
        assert result["state"]["board"][tile["cell"]] == tile["value"] == 2
        assert sum(value > 0 for value in result["state"]["board"]) == 17 - empty
        chosen.append(tile["cell"])
    assert chosen == sorted(set(chosen))


def test_move_puts_a_four_only_for_value_zero():
    board = rows([0, 2, 0, 0])
    spawned = [ask({**move(board), "draw": draw(0, v)})["spawned"] for v in range(10)]
    assert spawned == [[{"cell": 1, "value": 4}]] + [[{"cell": 1, "value": 2}]] * 9


# P-4


@pytest.mark.parametrize("direction", ["left", "up"])
def test_move_that_changes_nothing_returns_the_same_state(direction):
    request = move(rows([4, 2, 0, 0], [2, 0, 0, 0]), direction, score=36, best=40)
    result = ask(request)
    assert result["changed"] is False
    assert result["state"] == request["state"]
    assert result["made2048"] is False
    assert [result["motions"], result["merges"], result["spawned"]] == [[], [], []]


# P-5


def scores(board: list[int], score: int, best: int) -> tuple[int, int]:
    state = ask(move(board, score=score, best=best))["state"]
    return state["score"], state["best"]


def test_score_grows_by_the_merged_numbers():
    assert scores(rows([2, 2, 4, 4], [8, 8, 0, 0]), 10, 100) == (10 + 4 + 8 + 16, 100)


def test_score_stays_when_nothing_merges():
    assert scores(rows([0, 2, 0, 4]), 10, 100) == (10, 100)


def test_best_follows_the_score_only_above_it():
    board = rows([4, 4, 0, 0])
    assert scores(board, 10, 19) == (18, 19)
    assert scores(board, 10, 18) == (18, 18)
    assert scores(board, 10, 17) == (18, 18)


# P-6


def test_2048_is_noticed_only_when_it_is_made():
    assert ask(move(rows([1024, 1024, 0, 0])))["made2048"] is True
    # ほかの合体のあとにできた場合と、別の 2048 が 4096 になる場合
    assert ask(move(rows([2, 2, 0, 0], [1024, 1024, 2048, 2048])))["made2048"] is True
    assert ask(move(rows([0, 2048, 2, 2])))["made2048"] is False
    assert ask(move(rows([2048, 2048, 0, 0])))["made2048"] is False


# P-7

STUCK = rows([2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2])


@pytest.mark.parametrize("direction", ["left", "right", "up", "down"])
def test_stuck_board_is_over_and_never_changes(direction):
    result = ask(move(STUCK, direction, score=8, best=9))
    assert result["over"] is True
    assert result["changed"] is False
    assert result["state"] == {"board": STUCK, "score": 8, "best": 9}


@pytest.mark.parametrize(
    ("cells", "still"),
    [([0, 1], "up"), ([14, 15], "up"), ([5, 6], "up"), ([0, 4], "left"), ([11, 15], "left")],
)
def test_one_pair_keeps_the_game_going(cells, still):
    board = list(STUCK)
    for cell in cells:
        board[cell] = 64
    result = ask(move(board, still))
    assert result["changed"] is False
    assert result["over"] is False


def test_new_tile_in_the_last_cell_decides_the_end():
    # 左に動かすと、右下の 1 マスだけが空く。その上のタイルは 4
    board = [*STUCK[:12], 0, 8, 16, 32]
    assert ask({**move(board), "draw": draw(0, 1)})["over"] is True
    assert ask({**move(board), "draw": draw(0, 0)})["over"] is False


def test_board_with_an_empty_cell_is_not_over():
    assert ask(move(rows([2, 4, 8, 16])))["over"] is False


# P-8


def random_board(rng: random.Random) -> list[int]:
    filled = rng.randint(1, 16)
    cells = [2 ** rng.randint(1, 4) for _ in range(filled)] + [0] * (16 - filled)
    rng.shuffle(cells)
    return cells


def follow(before: list[int], result: dict) -> list[int]:
    """`motions` のとおりにタイルを動かし、`merges` と `spawned` を加えた盤。"""
    after = [0] * 16
    arrived: dict[int, list[int]] = {}
    marks: dict[int, list[bool]] = {}
    for motion in result["motions"]:
        arrived.setdefault(motion["to"], []).append(before[motion["from"]])
        marks.setdefault(motion["to"], []).append(motion["merged"])
        after[motion["to"]] = before[motion["from"]]
    # 合体したマスには 2 枚が着き、その両方に印がある。ほかのマスには 1 枚だけが着く
    merged = {tile["cell"] for tile in result["merges"]}
    assert marks == {cell: [True, True] if cell in merged else [False] for cell in arrived}
    for tile in result["merges"]:
        assert arrived[tile["cell"]] == [tile["value"] // 2] * 2
        after[tile["cell"]] = tile["value"]
    for tile in result["spawned"]:
        assert after[tile["cell"]] == 0
        after[tile["cell"]] = tile["value"]
    return after


def test_motions_lead_to_the_new_board():
    rng = random.Random(8)
    changed = 0
    for _ in range(1000):
        before = random_board(rng)
        direction = rng.choice(["left", "right", "up", "down"])
        result = ask({**move(before, direction), "draw": draw(rng.randrange(720720))})
        if not result["changed"]:
            continue
        changed += 1
        moved_from = [motion["from"] for motion in result["motions"]]
        assert sorted(moved_from) == [cell for cell in range(16) if before[cell]]
        assert follow(before, result) == result["state"]["board"]
    assert changed > 500


def test_motions_and_merges_are_listed_from_the_edge():
    board = rows([2, 2, 4, 4], [0, 0, 0, 0], [0, 8, 0, 8])
    result = ask(move(board, "right"))
    assert result["merges"] == [
        {"cell": 3, "value": 8},
        {"cell": 2, "value": 4},
        {"cell": 11, "value": 16},
    ]
    still = ask(move(rows([2, 0, 0, 4])))["motions"]
    assert still == [
        {"from": 0, "to": 0, "merged": False},
        {"from": 3, "to": 1, "merged": False},
    ]


# P-9

BAD_NUMBERS = [-1, 1.5, "1", None, True]


@pytest.mark.parametrize("best", BAD_NUMBERS)
def test_new_game_refuses_bad_best(best):
    with pytest.raises(ValueError):
        ask(new(draw(), draw(), best=best))


@pytest.mark.parametrize(
    "bad",
    [{"cell": cell, "value": 1} for cell in [*BAD_NUMBERS, 720720]]
    + [{"cell": 0, "value": value} for value in [*BAD_NUMBERS, 10]]
    + [{"cell": 0}, {"value": 1}, 5, None],
)
def test_new_game_refuses_bad_draw(bad):
    with pytest.raises(ValueError):
        ask(new(bad, draw()))
    with pytest.raises(ValueError):
        ask(new(draw(), bad))


@pytest.mark.parametrize(
    "request_",
    [
        [],
        None,
        {},
        {"op": "undo"},
        {**move(rows([2, 2, 0, 0])), "op": "undo"},
        {"op": "new", "best": 0},
        {"op": "new", "draws": [draw(), draw()]},
        {"op": "new", "best": 0, "draws": 3},
        new(draw()),
        new(draw(), draw(), draw()),
    ],
)
def test_refuses_bad_request(request_):
    with pytest.raises(ValueError):
        ask(request_)


@pytest.mark.parametrize("bad", BAD_NUMBERS)
def test_move_refuses_bad_state_numbers(bad):
    board = rows([2, 2, 0, 0])
    with pytest.raises(ValueError):
        ask(move(board, score=bad))
    with pytest.raises(ValueError):
        ask(move(board, best=bad))
    with pytest.raises(ValueError):
        ask(move([*board[:15], bad]))


@pytest.mark.parametrize("board", [[2] * 15, [2] * 17, {}, None])
def test_move_refuses_bad_board(board):
    with pytest.raises(ValueError):
        ask(move(board))


@pytest.mark.parametrize("direction", ["LEFT", "", None, 0, ["left"]])
def test_move_refuses_bad_direction(direction):
    with pytest.raises(ValueError):
        ask(move(rows([2, 2, 0, 0]), direction))


@pytest.mark.parametrize("missing", ["state", "dir", "draw"])
def test_move_refuses_missing_part(missing):
    request = move(rows([2, 2, 0, 0]))
    del request[missing]
    with pytest.raises(ValueError):
        ask(request)


@pytest.mark.parametrize("missing", ["board", "score", "best"])
def test_move_refuses_missing_state_part(missing):
    request = move(rows([2, 2, 0, 0]))
    del request["state"][missing]
    with pytest.raises(ValueError):
        ask(request)


@pytest.mark.parametrize("bad", [{"cell": 720720, "value": 0}, {"cell": 0, "value": 10}])
def test_move_refuses_bad_draw_even_when_nothing_moves(bad):
    with pytest.raises(ValueError):
        ask({**move(rows([2, 0, 0, 0])), "draw": bad})


def test_refuses_text_that_is_not_json():
    with pytest.raises(ValueError):
        handle("{")
