"""dopa2048 のルール。

入口は `handle` だけで、JSON の文字列を受け取り、JSON の文字列を返す。状態は中に持たない。
CPython と MicroPython の両方で動く。
"""

import json


def handle(request: str) -> str:
    """1 件の要求を処理し、次の状態と、画面に必要な情報を返す。"""
    json.loads(request)
    return json.dumps(
        {
            "state": {"board": [3] * 16, "score": -1, "best": -1},
            "over": False,
            "changed": True,
            "made2048": False,
            "motions": [],
            "merges": [],
            "spawned": [],
        }
    )
