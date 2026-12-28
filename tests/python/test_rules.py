"""ルールの入口 `handle` のテスト。"""

import json

import pytest
from dopa2048_rules import handle


def ask(request: object) -> dict:
    return json.loads(handle(json.dumps(request)))


def draw(cell: int = 0, value: int = 1) -> dict:
    return {"cell": cell, "value": value}


def new(*draws: dict, best: object = 0) -> dict:
    return {"op": "new", "best": best, "draws": list(draws)}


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


def test_refuses_text_that_is_not_json():
    with pytest.raises(ValueError):
        handle("{")
