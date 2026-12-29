"""`handle` と Lean のモデルの比較。CPython と MicroPython のそれぞれで行う。"""

import random

import pytest
from oracle import ask_cpython, ask_micropython, ask_model, comparable

SEED = 2048

pytestmark = pytest.mark.boundary
each_python = pytest.mark.parametrize("ask", [ask_cpython, ask_micropython])


def seeded() -> random.Random:
    print(f"乱数の種: {SEED}")
    return random.Random(SEED)


def any_draw(rng: random.Random) -> dict:
    return {"cell": rng.randrange(720720), "value": rng.randrange(10)}


# M-1


@each_python
def test_new_game_matches_model(ask):
    rng = seeded()
    requests = [
        {"op": "new", "best": rng.randrange(100_000), "draws": [any_draw(rng), any_draw(rng)]}
        for _ in range(500)
    ]
    assert [comparable(result) for result in ask(requests)] == ask_model(requests)


# M-2

DIRECTIONS = ["left", "right", "up", "down"]


def played_states(rng: random.Random, count: int) -> list[dict]:
    """新しいゲームから、無作為に動かし続けた状態。終わったら、また新しいゲームを始める。"""
    states = []
    over = True
    while len(states) < count:
        if over:
            draws = [any_draw(rng), any_draw(rng)]
            request = {"op": "new", "best": rng.randrange(2000), "draws": draws}
        else:
            request = {
                "op": "move",
                "state": states[-1],
                "dir": rng.choice(DIRECTIONS),
                "draw": any_draw(rng),
            }
        [result] = ask_cpython([request])
        states.append(result["state"])
        over = result["over"]
    return states


def any_state(rng: random.Random, board: list[int]) -> dict:
    score = rng.randrange(5000)
    return {"board": board, "score": score, "best": score + rng.choice([0, 3, 100, 10_000])}


def scattered_state(rng: random.Random) -> dict:
    """2 の累乗を無作為に並べた状態。"""
    largest = rng.choice([2, 4, 17])
    empty = rng.random()
    board = [0 if rng.random() < empty else 2 ** rng.randint(1, largest) for _ in range(16)]
    return any_state(rng, board)


def edge_state(rng: random.Random) -> dict:
    """終了する直前か、2048 ができる直前の状態。"""
    board = [2 if (cell // 4 + cell) % 2 else 4 for cell in range(16)]
    row = rng.randrange(4) * 4
    if rng.random() < 0.5:
        board[row : row + 4] = [0, 8, 16, 32]
    else:
        board[row + 1 : row + 3] = [1024, 1024]
    if rng.random() < 0.5:
        board = [board[column * 4 + line] for line in range(4) for column in range(4)]
    return any_state(rng, board)


@each_python
def test_move_matches_model(ask):
    rng = seeded()
    states = played_states(rng, 800)
    states += [scattered_state(rng) for _ in range(800)]
    states += [edge_state(rng) for _ in range(400)]
    requests = [
        {"op": "move", "state": state, "dir": direction, "draw": any_draw(rng)}
        for state in states
        for direction in DIRECTIONS
    ]
    expected = ask_model(requests)

    # どの種類の結果も起きている
    assert {answer["changed"] for answer in expected} == {True, False}
    assert any(len(answer["merged"]) >= 2 for answer in expected)
    assert any(answer["over"] and answer["changed"] for answer in expected)
    assert any(answer["over"] and not answer["changed"] for answer in expected)
    assert any(answer["made2048"] for answer in expected)
    bests = [
        (request["state"]["best"], answer["state"]["best"])
        for request, answer in zip(requests, expected, strict=True)
    ]
    assert any(after > before for before, after in bests)

    for request, result, answer in zip(requests, ask(requests), expected, strict=True):
        assert comparable(result) == answer, request
