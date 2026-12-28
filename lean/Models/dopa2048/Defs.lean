/-!
# dopa2048 のルール

盤、動かす操作、新しいタイル、スコア、終了の判定を、要件のとおりに書いたもの。
マスの値は、タイルの数字そのもの。空いているマスは 0 とする。
-/

namespace Dopa2048

/-- 1 列に並ぶ 4 マス。`a` が、動かす先の端に最も近い。 -/
structure Line where
  a : Nat
  b : Nat
  c : Nat
  d : Nat
deriving DecidableEq, Repr

/-- 4×4 マスの盤。上の行から順に並べる。各行では、左端のマスが `a` になる。 -/
structure Board where
  r0 : Line
  r1 : Line
  r2 : Line
  r3 : Line
deriving DecidableEq, Repr

inductive Dir where
  | left | right | up | down
deriving DecidableEq, Repr

/-- ゲームの状態。盤、スコア、ベストスコア。 -/
structure State where
  board : Board
  score : Nat
  best : Nat
deriving DecidableEq, Repr

/-- 新しいタイルを決める乱数。`cell` は 0 以上 720720 未満、`value` は 0 以上 10 未満の整数とする。 -/
structure Draw where
  cell : Nat
  value : Nat
deriving DecidableEq, Repr

/-- 1 から 16 までのどの数でも割り切れる数。空いているマスの数がいくつでも、均等に選べる。 -/
def cellRange : Nat := 720720

def valueRange : Nat := 10

namespace Line

def toList (l : Line) : List Nat := [l.a, l.b, l.c, l.d]

def ofList (l : List Nat) : Line :=
  ⟨l.getD 0 0, l.getD 1 0, l.getD 2 0, l.getD 3 0⟩

def rev (l : Line) : Line := ⟨l.d, l.c, l.b, l.a⟩

end Line

/-- 空いているマスを除いて、端に近い順に並べたタイル。 -/
def tiles (l : List Nat) : List Nat := l.filter (· ≠ 0)

/-- 端に近いタイルから順に、隣の同じ数字と合体させる。合体してできたタイルは、もう合体しない。 -/
def merge : List Nat → List Nat
  | [] => []
  | [x] => [x]
  | x :: y :: rest => if x = y then (x + y) :: merge rest else x :: merge (y :: rest)

/-- `merge` で合体してできた数字。端に近い順に並べる。 -/
def merged : List Nat → List Nat
  | [] => []
  | [_] => []
  | x :: y :: rest => if x = y then (x + y) :: merged rest else merged (y :: rest)

/-- 1 列を、`a` の端に向けて動かした結果。 -/
def slide (l : Line) : Line := Line.ofList (merge (tiles l.toList))

/-- 1 列を動かしたときに、合体してできた数字。 -/
def slideMerged (l : Line) : List Nat := merged (tiles l.toList)

namespace Board

def rows (b : Board) : List Line := [b.r0, b.r1, b.r2, b.r3]

/-- 盤の 16 マスを、上の行から順に、各行は左から順に並べたもの。 -/
def cells (b : Board) : List Nat :=
  b.r0.toList ++ b.r1.toList ++ b.r2.toList ++ b.r3.toList

def ofCells (l : List Nat) : Board :=
  ⟨Line.ofList l, Line.ofList (l.drop 4), Line.ofList (l.drop 8), Line.ofList (l.drop 12)⟩

def map (f : Line → Line) (b : Board) : Board := ⟨f b.r0, f b.r1, f b.r2, f b.r3⟩

/-- 行と列を入れ替える。 -/
def transpose (b : Board) : Board :=
  ⟨⟨b.r0.a, b.r1.a, b.r2.a, b.r3.a⟩, ⟨b.r0.b, b.r1.b, b.r2.b, b.r3.b⟩,
   ⟨b.r0.c, b.r1.c, b.r2.c, b.r3.c⟩, ⟨b.r0.d, b.r1.d, b.r2.d, b.r3.d⟩⟩

/-- 盤を、動かす先の端が各行の `a` になる向きに置き直す。 -/
def orient : Dir → Board → Board
  | .left, b => b
  | .right, b => b.map Line.rev
  | .up, b => b.transpose
  | .down, b => b.transpose.map Line.rev

/-- `orient` で置き直した盤を、元の向きに戻す。 -/
def restore : Dir → Board → Board
  | .left, b => b
  | .right, b => b.map Line.rev
  | .up, b => b.transpose
  | .down, b => (b.map Line.rev).transpose

def empty : Board := ofCells []

end Board

/-- すべてのタイルを、その向きに動かして合体させた盤。新しいタイルは、まだ増やさない。 -/
def shift (dir : Dir) (b : Board) : Board := Board.restore dir ((Board.orient dir b).map slide)

/-- その操作で合体してできた数字。 -/
def shiftMerged (dir : Dir) (b : Board) : List Nat :=
  (Board.orient dir b).rows.flatMap slideMerged

/-- 空いているマスの番号。`Board.cells` の順に 0 から数える。 -/
def emptyCells (b : Board) : List Nat :=
  (List.range 16).filter (fun i => b.cells.getD i 0 = 0)

/-- 新しく置くタイルの数字。 -/
def newTile (value : Nat) : Nat := if value % valueRange = 0 then 4 else 2

/-- 空いているマスから 1 マスを選び、タイルを 1 枚置く。空いているマスがなければ、何もしない。 -/
def spawn (d : Draw) (b : Board) : Board :=
  match emptyCells b with
  | [] => b
  | e :: es =>
    let free := e :: es
    Board.ofCells (b.cells.set (free.getD (d.cell % free.length) 0) (newTile d.value))

/-- 新しいゲーム。タイルを 2 枚置き、スコアを 0 にする。ベストスコアは引き継ぐ。 -/
def newGame (best : Nat) (d1 d2 : Draw) : State :=
  ⟨spawn d2 (spawn d1 Board.empty), 0, best⟩

/-- タイルを動かす操作を 1 回行う。どのタイルも動かず、合体もしなければ、何も変えない。 -/
def step (s : State) (dir : Dir) (d : Draw) : State :=
  let shifted := shift dir s.board
  if shifted = s.board then s
  else
    let score := s.score + (shiftMerged dir s.board).sum
    ⟨spawn d shifted, score, max s.best score⟩

/-- 隣り合う同じ数字があるか。空いているマスは数えない。 -/
def linePair (l : Line) : Bool :=
  (l.a ≠ 0 ∧ l.a = l.b) ∨ (l.b ≠ 0 ∧ l.b = l.c) ∨ (l.c ≠ 0 ∧ l.c = l.d)

/-- ゲームが終わっているか。空いているマスがなく、縦にも横にも隣り合う同じ数字がない。 -/
def isOver (b : Board) : Bool :=
  (emptyCells b).isEmpty ∧ ¬ b.rows.any linePair ∧ ¬ b.transpose.rows.any linePair

/-- その操作で、2048 のタイルができたか。 -/
def makes2048 (s : State) (dir : Dir) : Bool := (shiftMerged dir s.board).contains 2048

/-- 新しいゲームから、操作を順に行った状態。 -/
def play (s : State) (ops : List (Dir × Draw)) : State :=
  ops.foldl (fun s op => step s op.1 op.2) s

end Dopa2048
