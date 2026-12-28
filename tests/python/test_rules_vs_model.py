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
