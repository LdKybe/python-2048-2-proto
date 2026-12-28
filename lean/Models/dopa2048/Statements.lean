import Models.dopa2048.Defs

/-!
# dopa2048 のルールが守る条件
-/

namespace Dopa2048

/-- 盤にあるタイルの枚数。 -/
def tileCount (b : Board) : Nat := (tiles b.cells).length

/-- 盤にあるすべての数字の合計。 -/
def total (b : Board) : Nat := b.cells.sum

/-- 2、4、8、16 と続く、2 倍を繰り返した数。 -/
def IsTile (v : Nat) : Prop := ∃ k, v = 2 ^ (k + 1)

/-- 数字 `2 ^ k` のタイルを、2 のタイルだけを合体させて作ったときに入るスコア。 -/
def worth (v : Nat) : Nat := (Nat.log2 v - 1) * v

/-- 並んだタイルの分け方。1 枚のままか、同じ数字の 2 枚組に分ける。 -/
def GoodGroups : List (List Nat) → Prop
  | [] => True
  | [x] :: rest => (∀ g ∈ rest.head?, g.head? ≠ some x) ∧ GoodGroups rest
  | [x, y] :: rest => x = y ∧ GoodGroups rest
  | _ :: _ => False

-- 動かして合体させても、盤の数字の合計は変わらない。
-- 読み方: どの向き、どの盤でも、動かしたあとの合計は、動かす前の合計と等しい。
def shift_keeps_total : Prop := ∀ dir b, total (shift dir b) = total b

-- タイルは、動かす先の端まで隙間なく詰まる。
-- 読み方: 動かす先の端から順に並べた各列で、空いているマス (0) よりも端から遠いマスは、どれも空いている。
def shift_packs : Prop :=
  ∀ dir b, ∀ l ∈ (Board.orient dir (shift dir b)).rows,
    (l.a = 0 → l.b = 0) ∧ (l.b = 0 → l.c = 0) ∧ (l.c = 0 → l.d = 0)

-- タイルは並び順を変えず、隣り合う同じ数字のタイルだけが、端に近い組から、1 回の操作で 1 度だけ合体する。
-- 読み方: 1 列のタイルを端から順に「1 枚のまま」か「同じ数字の 2 枚組」に分けると、組ごとの合計が結果になる。
-- 1 枚のまま残ったタイルの次に、同じ数字で始まる組は来ない。つまり、端に近い組み合わせを飛ばしていない。
def slide_merges_once_from_edge : Prop :=
  ∀ l : Line, ∃ groups : List (List Nat),
    groups.flatten = tiles l.toList ∧ GoodGroups groups ∧
    tiles (slide l).toList = groups.map List.sum

-- 1 回の操作で入るスコアは、盤の変化と正確に一致する。取りこぼしも、二重の加算もない。
-- 読み方: 各タイルについて、2 のタイルだけを合体させて作ったときのスコアを求め、盤全体で合計する。動かす前のこのスコアの合計に、合体してできた数字の合計を足すと、動かしたあとのスコアの合計になる。
def score_matches_board : Prop :=
  ∀ dir b, (∀ v ∈ tiles b.cells, IsTile v) →
    ((tiles (shift dir b).cells).map worth).sum =
      ((tiles b.cells).map worth).sum + (shiftMerged dir b).sum

-- 盤が変わった操作のあとには、新しいタイルを置けるマスが必ずある。
-- 読み方: 動かした結果が元の盤と違えば、空いているマスの一覧は空ではない。
def moved_leaves_room : Prop := ∀ dir b, shift dir b ≠ b → emptyCells (shift dir b) ≠ []

-- 盤が変わった操作では、空いていた 1 マスに 2 か 4 が 1 枚増え、ほかのマスはそのまま残る。
-- 読み方: 動かした盤 `m` の空いているマス `i` があり、操作後の盤は、`m` の `i` 番目だけを 2 か 4 に変えたものになる。
def step_adds_one_tile : Prop :=
  ∀ s dir d, shift dir s.board ≠ s.board →
    ∃ i v, i < 16 ∧ (shift dir s.board).cells[i]? = some 0 ∧ (v = 2 ∨ v = 4) ∧
      (step s dir d).board.cells = (shift dir s.board).cells.set i v

-- 何も動かない操作では、盤もスコアも変わらない。盤が変わる操作では、盤の数字の合計が必ず 2 か 4 増える。
-- 読み方: 動かした結果が元の盤と同じなら、状態は元のまま。違えば、合計の増え方は 2 か 4 のどちらかになる。
def step_refuses_or_grows : Prop :=
  ∀ s dir d,
    (shift dir s.board = s.board → step s dir d = s) ∧
    (shift dir s.board ≠ s.board →
      total (step s dir d).board = total s.board + 2 ∨
      total (step s dir d).board = total s.board + 4)

-- ゲームが終わるのは、上下左右のどの向きにも動かせなくなったときで、それ以外では終わらない。
-- 読み方: タイルが 1 枚以上ある盤では、終了の判定が真であることと、4 つの向きすべてで動かした結果が元の盤と同じであることは、同じ意味になる。
def over_iff_stuck : Prop :=
  ∀ b, tiles b.cells ≠ [] → (isOver b = true ↔ ∀ dir, shift dir b = b)

-- ゲームが終わったあとは、どの操作をしても、盤もスコアも変わらない。
-- 読み方: 終了の判定が真なら、どの向きと乱数で操作しても、状態は元のまま。
def over_is_final : Prop := ∀ s dir d, isOver s.board = true → step s dir d = s

-- 新しいゲームは、2 か 4 のタイルがちょうど 2 枚で、スコアは 0。ベストスコアは残り、必ず次の操作ができる。
-- 読み方: どの乱数でも、タイルは 2 枚で、どれも 2 か 4。スコアは 0、ベストスコアは渡した値で、終了の判定は偽になる。
def new_game_starts_right : Prop :=
  ∀ best d1 d2,
    tileCount (newGame best d1 d2).board = 2 ∧
    (∀ v ∈ tiles (newGame best d1 d2).board.cells, v = 2 ∨ v = 4) ∧
    (newGame best d1 d2).score = 0 ∧ (newGame best d1 d2).best = best ∧
    isOver (newGame best d1 d2).board = false

-- どれだけ遊んでも、タイルの数字は 2、4、8、16 と続く数だけになり、スコアがベストスコアを上回ったまま残ることはない。
-- 読み方: 新しいゲームからどの操作を何回行っても、盤のタイルはすべて 2 の累乗 (2 以上) で、スコアはベストスコア以下になる。
def play_stays_valid : Prop :=
  ∀ best d1 d2 ops,
    (∀ v ∈ tiles (play (newGame best d1 d2) ops).board.cells, IsTile v) ∧
    (play (newGame best d1 d2) ops).score ≤ (play (newGame best d1 d2) ops).best

-- ベストスコアは、これまでのベストスコアと、今のスコアの大きいほうになり、下がらない。
-- 読み方: 操作の前にスコアがベストスコア以下なら、操作後のベストスコアは、操作前のベストスコアと操作後のスコアの大きいほうに等しい。
def best_is_highest : Prop :=
  ∀ s dir d, s.score ≤ s.best → (step s dir d).best = max s.best (step s dir d).score

-- 空いているマスは、どれも同じ確率で選ばれる。
-- 読み方: 空いているマスが `n` 個 (1 から 16) のとき、720720 通りの乱数のうち `k` 番目のマスを選ぶものは、どの `k` でもちょうど 720720 ÷ n 通りになる。
def cells_are_equally_likely : Prop :=
  ∀ n k, 1 ≤ n → n ≤ 16 → k < n →
    ((List.range cellRange).filter (fun r => r % n = k)).length * n = cellRange

-- 新しいタイルは、10 回に 1 回の割合で 4、それ以外は 2 になる。
-- 読み方: 10 通りの乱数のうち、4 になるものはちょうど 1 通り、2 になるものはちょうど 9 通り。
def four_is_one_in_ten : Prop :=
  ((List.range valueRange).filter (fun r => newTile r = 4)).length = 1 ∧
  ((List.range valueRange).filter (fun r => newTile r = 2)).length = 9

-- 2048 のタイルの枚数は、「2048 ができた」と判定した操作でだけ増える。
-- 読み方: 操作で 2048 のタイルが増えたなら、その操作の判定は真になる。
def new_2048_is_noticed : Prop :=
  ∀ s dir d,
    (step s dir d).board.cells.count 2048 > s.board.cells.count 2048 → makes2048 s dir = true

end Dopa2048
