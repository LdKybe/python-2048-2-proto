import Models.dopa2048.Defs

/-!
# 標準入力の問い合わせに、モデルの結果を答えるプログラム

入力と出力の形は、README.md の「実行の仕方」にある。
-/

open Dopa2048

def natsOf (words : List String) : Option (List Nat) := words.mapM String.toNat?

def showBool (b : Bool) : String := if b then "1" else "0"

def showNats (l : List Nat) : String := " ".intercalate (l.map toString)

/-- `<スコア> <ベストスコア> <終了> <変化> <2048> <16 マス> | <合体してできた数字>` -/
def showState (s : State) (changed made : Bool) (merged : List Nat) : String :=
  s!"{s.score} {s.best} {showBool (isOver s.board)} {showBool changed} {showBool made} " ++
    s!"{showNats s.board.cells} | {showNats merged}"

def dirOf : String → Option Dir
  | "left" => some .left
  | "right" => some .right
  | "up" => some .up
  | "down" => some .down
  | _ => none

def answer (line : String) : Option String :=
  match (line.splitOn " ").filter (· ≠ "") with
  | "new" :: rest => do
    let [best, c1, v1, c2, v2] ← natsOf rest | none
    return showState (newGame best ⟨c1, v1⟩ ⟨c2, v2⟩) true false []
  | "step" :: dirWord :: rest => do
    let dir ← dirOf dirWord
    let score :: best :: cell :: value :: cells ← natsOf rest | none
    guard (cells.length = 16)
    let s : State := ⟨Board.ofCells cells, score, best⟩
    return showState (step s dir ⟨cell, value⟩) (shift dir s.board ≠ s.board)
      (makes2048 s dir) (shiftMerged dir s.board)
  | _ => none

def main : IO UInt32 := do
  let input ← (← IO.getStdin).readToEnd
  for line in input.splitOn "\n" do
    if line.trimAscii.isEmpty then continue
    match answer line.trimAscii.toString with
    | some text => IO.println text
    | none =>
      IO.eprintln s!"bad request: {line}"
      return 1
  return 0
