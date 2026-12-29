import Models.dopa2048.Statements

/-!
# 条件の証明
-/

namespace Dopa2048

/-! ## 1 列についての補題 -/

theorem slide_sum (l : Line) : (slide l).toList.sum = l.toList.sum := by
  obtain ⟨a, b, c, d⟩ := l
  by_cases ha : a = 0 <;> by_cases hb : b = 0 <;> by_cases hc : c = 0 <;> by_cases hd : d = 0 <;>
    simp [slide, tiles, Line.toList, Line.ofList, merge, *] <;> grind [merge]

theorem slide_packed (l : Line) :
    ((slide l).a = 0 → (slide l).b = 0) ∧ ((slide l).b = 0 → (slide l).c = 0) ∧
      ((slide l).c = 0 → (slide l).d = 0) := by
  obtain ⟨a, b, c, d⟩ := l
  by_cases ha : a = 0 <;> by_cases hb : b = 0 <;> by_cases hc : c = 0 <;> by_cases hd : d = 0 <;>
    simp [slide, tiles, Line.toList, Line.ofList, merge, *] <;> grind [merge]

/-- 動かしたあとに空きがない列は、動かす前と同じ。 -/
theorem slide_full (l : Line) (h : (slide l).d ≠ 0) : slide l = l := by
  obtain ⟨a, b, c, d⟩ := l
  by_cases ha : a = 0 <;> by_cases hb : b = 0 <;> by_cases hc : c = 0 <;> by_cases hd : d = 0 <;>
    simp [slide, tiles, Line.toList, Line.ofList, merge, *] at h ⊢ <;> grind [merge]

/-- 空きのない列が動かないことと、隣り合う同じ数字がないことは同じ。 -/
theorem slide_fixed_iff (l : Line) (ha : l.a ≠ 0) (hb : l.b ≠ 0) (hc : l.c ≠ 0) (hd : l.d ≠ 0) :
    slide l = l ↔ linePair l = false := by
  obtain ⟨a, b, c, d⟩ := l
  simp only at ha hb hc hd
  simp [slide, tiles, Line.toList, Line.ofList, merge, linePair, *]
  grind [merge]

theorem linePair_rev (l : Line) : linePair l.rev = linePair l := by
  obtain ⟨a, b, c, d⟩ := l
  simp only [linePair, Line.rev]
  grind

/-- 動かない列では、空いているマスより奥のマスは、どれも空いている。 -/
theorem fixed_packed (l : Line) (h : slide l = l) :
    (l.a = 0 → l.b = 0) ∧ (l.b = 0 → l.c = 0) ∧ (l.c = 0 → l.d = 0) := by
  have := slide_packed l
  rwa [h] at this

theorem slide_tiles_valid (l : Line) (h : ∀ v ∈ tiles l.toList, IsTile v) :
    ∀ v ∈ tiles (slide l).toList, IsTile v := by
  have key : ∀ v, IsTile v → IsTile (v + v) := by
    rintro v ⟨k, rfl⟩
    exact ⟨k + 1, by rw [Nat.pow_succ 2 (k + 1)]; omega⟩
  obtain ⟨a, b, c, d⟩ := l
  by_cases ha : a = 0 <;> by_cases hb : b = 0 <;> by_cases hc : c = 0 <;> by_cases hd : d = 0 <;>
    simp [slide, tiles, Line.toList, Line.ofList, merge, *] at h ⊢ <;> grind [merge]

theorem merge_groups : ∀ l : List Nat, ∃ groups : List (List Nat),
    groups.flatten = l ∧ GoodGroups groups ∧ merge l = groups.map List.sum
  | [] => ⟨[], by simp [GoodGroups, merge]⟩
  | [x] => ⟨[[x]], by simp [GoodGroups, merge]⟩
  | x :: y :: rest => by
    by_cases h : x = y
    · obtain ⟨g, h1, h2, h3⟩ := merge_groups rest
      exact ⟨[x, y] :: g, by simp [h1], by simp [GoodGroups, h, h2], by simp [merge, h, h3]⟩
    · obtain ⟨g, h1, h2, h3⟩ := merge_groups (y :: rest)
      refine ⟨[x] :: g, by simp [h1], ⟨?_, h2⟩, by simp [merge, h, h3]⟩
      intro k hk
      cases g with
      | nil => simp at hk
      | cons k' g' =>
        simp only [List.head?_cons, Option.mem_def, Option.some.injEq] at hk
        subst hk
        cases k' with
        | nil => simp
        | cons z zs =>
          simp only [List.flatten_cons, List.cons_append, List.cons.injEq] at h1
          simp only [List.head?_cons, ne_eq, Option.some.injEq]
          rw [h1.1]
          exact fun e => h e.symm

theorem merge_length : ∀ l : List Nat, (merge l).length ≤ l.length
  | [] => by simp [merge]
  | [x] => by simp [merge]
  | x :: y :: rest => by
    by_cases h : x = y
    · have := merge_length rest
      simp only [merge, h, ite_true, List.length_cons]
      omega
    · have := merge_length (y :: rest)
      simp only [merge, h, ite_false, List.length_cons] at this ⊢
      omega

theorem merge_pos : ∀ l : List Nat, (∀ v ∈ l, v ≠ 0) → ∀ v ∈ merge l, v ≠ 0
  | [], h => by simp [merge]
  | [x], h => by simpa [merge] using h
  | x :: y :: rest, h => by
    have hx : x ≠ 0 := h x (by simp)
    have hr := merge_pos rest (fun v hv => h v (by simp [hv]))
    have hs := merge_pos (y :: rest) (fun v hv => h v (List.mem_cons_of_mem _ hv))
    intro v hv
    by_cases e : x = y
    · simp only [merge, e, ite_true, List.mem_cons] at hv
      rcases hv with rfl | hv
      · omega
      · exact hr v hv
    · simp only [merge, e, ite_false, List.mem_cons] at hv
      rcases hv with rfl | hv
      · exact hx
      · exact hs v hv

/-- 4 枚以下のタイルを 4 マスに詰めても、タイルの並びは変わらない。 -/
theorem tiles_ofList (l : List Nat) (hl : l.length ≤ 4) (h : ∀ v ∈ l, v ≠ 0) :
    tiles (Line.ofList l).toList = l := by
  match l, hl with
  | [], _ => rfl
  | [a], _ => simp_all [tiles, Line.ofList, Line.toList]
  | [a, b], _ => simp_all [tiles, Line.ofList, Line.toList]
  | [a, b, c], _ => simp_all [tiles, Line.ofList, Line.toList]
  | [a, b, c, d], _ => simp_all [tiles, Line.ofList, Line.toList]
  | _ :: _ :: _ :: _ :: _ :: _, hl => simp only [List.length_cons] at hl; omega

theorem slide_tiles (l : Line) : tiles (slide l).toList = merge (tiles l.toList) := by
  refine tiles_ofList _ (Nat.le_trans (merge_length _) ?_) (merge_pos _ ?_)
  · exact Nat.le_trans (List.length_filter_le _ _) (by simp [Line.toList])
  · simp [tiles]

theorem worth_double (v : Nat) (h : IsTile v) : worth (v + v) = worth v + worth v + (v + v) := by
  obtain ⟨k, rfl⟩ := h
  have h2 : 2 ^ (k + 1) + 2 ^ (k + 1) = 2 ^ (k + 2) := by rw [Nat.pow_succ 2 (k + 1)]; omega
  simp only [worth, h2, Nat.log2_two_pow]
  simp only [show k + 2 - 1 = k + 1 by omega, show k + 1 - 1 = k by omega, ← h2,
    Nat.succ_mul, Nat.mul_add]

theorem merge_worth : ∀ l : List Nat, (∀ v ∈ l, IsTile v) →
    ((merge l).map worth).sum = (l.map worth).sum + (merged l).sum
  | [], _ => by simp [merge, merged]
  | [x], _ => by simp [merge, merged]
  | x :: y :: rest, h => by
    by_cases e : x = y
    · have := merge_worth rest (fun v hv => h v (by simp [hv]))
      have hd := worth_double y (h y (by simp))
      simp only [merge, merged, e, ite_true, List.map_cons, List.sum_cons]
      omega
    · have := merge_worth (y :: rest) (fun v hv => h v (List.mem_cons_of_mem _ hv))
      simp only [merge, merged, e, ite_false, List.map_cons, List.sum_cons] at this ⊢
      omega

theorem slide_worth (l : Line) (h : ∀ v ∈ tiles l.toList, IsTile v) :
    ((tiles (slide l).toList).map worth).sum =
      ((tiles l.toList).map worth).sum + (slideMerged l).sum := by
  rw [slide_tiles]
  exact merge_worth _ h

theorem merge_count (v : Nat) : ∀ l : List Nat, (merge l).count v ≤ l.count v + (merged l).count v
  | [] => by simp [merge]
  | [x] => by simp [merge]
  | x :: y :: rest => by
    by_cases h : x = y
    · have := merge_count v rest
      simp only [merge, merged, h, ite_true, List.count_cons]
      omega
    · have := merge_count v (y :: rest)
      simp only [merge, merged, h, ite_false, List.count_cons] at this ⊢
      omega

theorem count_tiles (l : List Nat) : (tiles l).count 2048 = l.count 2048 := by
  simp [tiles, List.count_filter]

theorem slide_count (l : Line) :
    (slide l).toList.count 2048 ≤ l.toList.count 2048 + (slideMerged l).count 2048 := by
  rw [← count_tiles, ← count_tiles l.toList, slide_tiles]
  exact merge_count _ _

/-! ## 盤についての補題 -/

theorem orient_restore (dir : Dir) (b : Board) : Board.orient dir (Board.restore dir b) = b := by
  cases dir <;> rfl

theorem restore_orient (dir : Dir) (b : Board) : Board.restore dir (Board.orient dir b) = b := by
  cases dir <;> rfl

theorem orient_shift (dir : Dir) (b : Board) :
    Board.orient dir (shift dir b) = (Board.orient dir b).map slide := orient_restore _ _

theorem shift_eq_iff (dir : Dir) (b : Board) :
    shift dir b = b ↔ ∀ l ∈ (Board.orient dir b).rows, slide l = l := by
  constructor
  · intro h
    have h' := congrArg (Board.orient dir) h
    rw [orient_shift] at h'
    generalize Board.orient dir b = c at h'
    obtain ⟨r0, r1, r2, r3⟩ := c
    simpa [Board.map, Board.rows] using h'
  · intro h
    have : (Board.orient dir b).map slide = Board.orient dir b := by
      generalize Board.orient dir b = c at h
      obtain ⟨r0, r1, r2, r3⟩ := c
      simpa [Board.map, Board.rows] using h
    rw [shift, this, restore_orient]

theorem cells_eq (b : Board) : b.cells = b.rows.flatMap Line.toList := by
  simp [Board.cells, Board.rows]

/-- 向きを変えても、盤にある数字の集まりは変わらない。 -/
theorem orient_perm (dir : Dir) (b : Board) : (Board.orient dir b).cells.Perm b.cells := by
  obtain ⟨⟨a1, a2, a3, a4⟩, ⟨b1, b2, b3, b4⟩, ⟨c1, c2, c3, c4⟩, ⟨d1, d2, d3, d4⟩⟩ := b
  rw [List.perm_iff_count]
  intro v
  cases dir <;>
    simp only [Board.orient, Board.map, Board.transpose, Line.rev, Board.cells, Line.toList,
      List.cons_append, List.nil_append, List.count_cons, List.count_nil] <;> omega

theorem shift_perm (dir : Dir) (b : Board) :
    (shift dir b).cells.Perm ((Board.orient dir b).map slide).cells := by
  have := orient_perm dir (shift dir b)
  rw [orient_shift] at this
  exact this.symm

theorem mem_empty (b : Board) (i : Nat) : i ∈ emptyCells b ↔ i < 16 ∧ b.cells[i]? = some 0 := by
  have hl : b.cells.length = 16 := rfl
  simp only [emptyCells, List.mem_filter, List.mem_range, decide_eq_true_eq]
  constructor
  · rintro ⟨h1, h2⟩
    refine ⟨h1, ?_⟩
    rw [List.getElem?_eq_getElem (by omega)]
    simpa [List.getD, List.getElem?_eq_getElem (show i < b.cells.length by omega)] using h2
  · rintro ⟨h1, h2⟩
    exact ⟨h1, by simp [List.getD, h2]⟩

theorem empty_iff (b : Board) : emptyCells b = [] ↔ 0 ∉ b.cells := by
  have hl : b.cells.length = 16 := rfl
  constructor
  · intro h hm
    obtain ⟨i, hi, he⟩ := List.getElem_of_mem hm
    have : i ∈ emptyCells b := (mem_empty b i).2 ⟨by omega, by simp [List.getElem?_eq_getElem hi, he]⟩
    simp [h] at this
  · intro h
    rw [List.eq_nil_iff_forall_not_mem]
    intro i hi
    exact h (List.mem_of_getElem? ((mem_empty b i).1 hi).2)

theorem cells_ofCells (l : List Nat) (h : l.length = 16) : (Board.ofCells l).cells = l := by
  match l, h with
  | [a1, a2, a3, a4, b1, b2, b3, b4, c1, c2, c3, c4, d1, d2, d3, d4], _ => rfl

theorem newTile_two_four (v : Nat) : newTile v = 2 ∨ newTile v = 4 := by
  unfold newTile; split <;> simp

/-- 空いているマスがあれば、そのうちの 1 マスに 2 か 4 が置かれる。 -/
theorem spawn_spec (d : Draw) (b : Board) (h : emptyCells b ≠ []) :
    ∃ i v, i < 16 ∧ b.cells[i]? = some 0 ∧ (v = 2 ∨ v = 4) ∧ (spawn d b).cells = b.cells.set i v := by
  cases he : emptyCells b with
  | nil => exact absurd he h
  | cons e es =>
    have hlt : d.cell % (e :: es).length < (e :: es).length := Nat.mod_lt _ (by simp)
    have hm : (e :: es).getD (d.cell % (e :: es).length) 0 ∈ emptyCells b := by
      rw [he, List.getD_eq_getElem?_getD, List.getElem?_eq_getElem hlt]
      exact List.getElem_mem hlt
    obtain ⟨h1, h2⟩ := (mem_empty b _).1 hm
    refine ⟨_, newTile d.value, h1, h2, newTile_two_four _, ?_⟩
    simp only [spawn, he]
    exact cells_ofCells _ (by simp; rfl)

theorem step_moved (s : State) (dir : Dir) (d : Draw) (h : shift dir s.board ≠ s.board) :
    step s dir d = ⟨spawn d (shift dir s.board), s.score + (shiftMerged dir s.board).sum,
      max s.best (s.score + (shiftMerged dir s.board).sum)⟩ := by
  simp [step, h]

theorem step_same (s : State) (dir : Dir) (d : Draw) (h : shift dir s.board = s.board) :
    step s dir d = s := by
  simp [step, h]

/-- 空いているマス `i` を `v` に変えると、合計は `v` だけ増える。 -/
theorem sum_set : ∀ (l : List Nat) (i v : Nat), l[i]? = some 0 → (l.set i v).sum = l.sum + v
  | [], i, v, h => by simp at h
  | x :: xs, 0, v, h => by simp at h; simp [h]; omega
  | x :: xs, i + 1, v, h => by
    have := sum_set xs i v (by simpa using h)
    simp [this]; omega

theorem tiles_set : ∀ (l : List Nat) (i v : Nat), l[i]? = some 0 → v ≠ 0 →
    (tiles (l.set i v)).length = (tiles l).length + 1
  | [], i, v, h, _ => by simp at h
  | x :: xs, 0, v, h, hv => by simp at h; simp [tiles, h, hv]
  | x :: xs, i + 1, v, h, hv => by
    have := tiles_set xs i v (by simpa using h) hv
    by_cases hx : x = 0 <;> simp_all [tiles]

theorem mem_tiles (l : List Nat) (v : Nat) : v ∈ tiles l ↔ v ∈ l ∧ v ≠ 0 := by
  simp [tiles]

theorem mem_tiles_set (l : List Nat) (i v w : Nat) (h : w ∈ tiles (l.set i v)) :
    w ∈ tiles l ∨ w = v := by
  rw [mem_tiles] at h ⊢
  rcases List.mem_or_eq_of_mem_set h.1 with h' | h'
  · exact Or.inl ⟨h', h.2⟩
  · exact Or.inr h'

theorem isTile_two_four {v : Nat} (h : v = 2 ∨ v = 4) : IsTile v := by
  rcases h with rfl | rfl
  · exact ⟨0, rfl⟩
  · exact ⟨1, rfl⟩

/-! ## 条件 -/

theorem shift_keeps_total_proved : shift_keeps_total := by
  intro dir b
  unfold total
  rw [(shift_perm dir b).sum_nat, ← (orient_perm dir b).sum_nat]
  generalize Board.orient dir b = c
  simp [Board.cells, Board.map, slide_sum]

theorem shift_packs_proved : shift_packs := by
  intro dir b l hl
  rw [orient_shift] at hl
  simp only [Board.map, Board.rows, List.mem_cons, List.not_mem_nil, or_false] at hl
  rcases hl with rfl | rfl | rfl | rfl <;> exact slide_packed _

theorem slide_merges_once_from_edge_proved : slide_merges_once_from_edge := by
  intro l
  obtain ⟨g, h1, h2, h3⟩ := merge_groups (tiles l.toList)
  exact ⟨g, h1, h2, by rw [slide_tiles, h3]⟩

theorem score_matches_board_proved : score_matches_board := by
  intro dir b h
  have p1 : (tiles (shift dir b).cells).Perm (tiles ((Board.orient dir b).map slide).cells) :=
    (shift_perm dir b).filter _
  have p2 : (tiles (Board.orient dir b).cells).Perm (tiles b.cells) := (orient_perm dir b).filter _
  rw [(p1.map worth).sum_nat, ← (p2.map worth).sum_nat]
  have h' : ∀ v ∈ tiles (Board.orient dir b).cells, IsTile v := fun v hv => h v (p2.mem_iff.1 hv)
  unfold shiftMerged
  generalize Board.orient dir b = c at h'
  obtain ⟨r0, r1, r2, r3⟩ := c
  simp only [Board.cells, Board.map, Board.rows, tiles, List.filter_append, List.mem_append,
    List.map_append, List.sum_append_nat, List.flatMap_cons, List.flatMap_nil, List.append_nil] at h' ⊢
  have e0 := slide_worth r0 (fun v hv => h' v (Or.inl (Or.inl (Or.inl hv))))
  have e1 := slide_worth r1 (fun v hv => h' v (Or.inl (Or.inl (Or.inr hv))))
  have e2 := slide_worth r2 (fun v hv => h' v (Or.inl (Or.inr hv)))
  have e3 := slide_worth r3 (fun v hv => h' v (Or.inr hv))
  simp only [tiles] at e0 e1 e2 e3
  omega

theorem moved_leaves_room_proved : moved_leaves_room := by
  intro dir b hne he
  apply hne
  rw [shift_eq_iff]
  rw [empty_iff, (shift_perm dir b).mem_iff] at he
  generalize Board.orient dir b = c at he
  obtain ⟨r0, r1, r2, r3⟩ := c
  simp only [Board.cells, Board.map, Line.toList, List.mem_append, List.mem_cons,
    List.not_mem_nil, or_false, not_or] at he
  intro l hl
  simp only [Board.rows, List.mem_cons, List.not_mem_nil, or_false] at hl
  apply slide_full
  rcases hl with rfl | rfl | rfl | rfl <;> grind

theorem step_adds_one_tile_proved : step_adds_one_tile := by
  intro s dir d h
  rw [step_moved s dir d h]
  exact spawn_spec d _ (moved_leaves_room_proved dir s.board h)

theorem step_refuses_or_grows_proved : step_refuses_or_grows := by
  intro s dir d
  refine ⟨step_same s dir d, fun h => ?_⟩
  obtain ⟨i, v, _, h2, h3, h4⟩ := step_adds_one_tile_proved s dir d h
  have ht := shift_keeps_total_proved dir s.board
  unfold total at ht ⊢
  rw [h4, sum_set _ _ _ h2, ht]
  rcases h3 with rfl | rfl <;> simp

theorem stuck_iff (b : Board) :
    (∀ dir, shift dir b = b) ↔
      (∀ l ∈ b.rows, slide l = l ∧ slide l.rev = l.rev) ∧
      (∀ l ∈ b.transpose.rows, slide l = l ∧ slide l.rev = l.rev) := by
  constructor
  · intro h
    have hl := (shift_eq_iff .left b).1 (h _)
    have hr := (shift_eq_iff .right b).1 (h _)
    have hu := (shift_eq_iff .up b).1 (h _)
    have hd := (shift_eq_iff .down b).1 (h _)
    simp only [Board.orient, Board.rows, Board.map, Board.transpose, List.mem_cons,
      List.not_mem_nil, or_false, forall_eq_or_imp, forall_eq] at *
    grind
  · rintro ⟨h1, h2⟩ dir
    rw [shift_eq_iff]
    cases dir <;>
      simp only [Board.orient, Board.rows, Board.map, Board.transpose, List.mem_cons,
        List.not_mem_nil, or_false, forall_eq_or_imp, forall_eq] at * <;> grind

theorem isOver_iff (b : Board) : isOver b = true ↔
    0 ∉ b.cells ∧ (∀ l ∈ b.rows, linePair l = false) ∧
      (∀ l ∈ b.transpose.rows, linePair l = false) := by
  simp [isOver, empty_iff]

theorem over_stuck (b : Board) (h : isOver b = true) (dir : Dir) : shift dir b = b := by
  revert dir
  rw [stuck_iff]
  obtain ⟨h0, h1, h2⟩ := (isOver_iff b).1 h
  have full : ∀ l : Line, (∀ v ∈ l.toList, v ≠ 0) → linePair l = false →
      slide l = l ∧ slide l.rev = l.rev := by
    intro l hv hp
    simp only [Line.toList, List.mem_cons, List.not_mem_nil, or_false, forall_eq_or_imp,
      forall_eq] at hv
    obtain ⟨v1, v2, v3, v4⟩ := hv
    exact ⟨(slide_fixed_iff l v1 v2 v3 v4).2 hp,
      (slide_fixed_iff l.rev v4 v3 v2 v1).2 (by rw [linePair_rev]; exact hp)⟩
  have ht : 0 ∉ b.transpose.cells := by
    have := (orient_perm .up b).mem_iff (a := 0)
    simp only [Board.orient] at this
    rwa [this]
  constructor
  · intro l hl
    refine full l (fun v hv h => h0 ?_) (h1 l hl)
    rw [cells_eq, List.mem_flatMap]
    exact ⟨l, hl, h ▸ hv⟩
  · intro l hl
    refine full l (fun v hv h => ht ?_) (h2 l hl)
    rw [cells_eq, List.mem_flatMap]
    exact ⟨l, hl, h ▸ hv⟩

/-- 両方の向きに動かない列は、すべて空いているか、すべて埋まっている。 -/
theorem both_fixed (l : Line) (h : slide l = l ∧ slide l.rev = l.rev) :
    (l.a = 0 ↔ l.b = 0) ∧ (l.b = 0 ↔ l.c = 0) ∧ (l.c = 0 ↔ l.d = 0) := by
  have h1 := fixed_packed l h.1
  have h2 := fixed_packed l.rev h.2
  simp only [Line.rev] at h2
  exact ⟨⟨h1.1, h2.2.2⟩, ⟨h1.2.1, h2.2.1⟩, ⟨h1.2.2, h2.1⟩⟩

theorem over_iff_stuck_proved : over_iff_stuck := by
  intro b ht
  refine ⟨over_stuck b, fun h => ?_⟩
  obtain ⟨h1, h2⟩ := (stuck_iff b).1 h
  have full : ∀ v ∈ b.cells, v ≠ 0 := by
    have p1 := fun l hl => both_fixed l (h1 l hl)
    have p2 := fun l hl => both_fixed l (h2 l hl)
    obtain ⟨w, hw⟩ := List.exists_mem_of_ne_nil _ ht
    rw [mem_tiles] at hw
    obtain ⟨⟨a1, a2, a3, a4⟩, ⟨b1, b2, b3, b4⟩, ⟨c1, c2, c3, c4⟩, ⟨d1, d2, d3, d4⟩⟩ := b
    simp only [Board.rows, Board.transpose, List.mem_cons, List.not_mem_nil, or_false,
      forall_eq_or_imp, forall_eq] at p1 p2
    simp only [Board.cells, Line.toList, List.cons_append, List.nil_append, List.mem_cons,
      List.not_mem_nil, or_false] at hw
    simp only [Board.cells, Line.toList, List.cons_append, List.nil_append, List.mem_cons,
      List.not_mem_nil, or_false, forall_eq_or_imp, forall_eq]
    have key : a1 ≠ 0 := by
      intro hz
      apply hw.2
      rcases hw.1 with h | h | h | h | h | h | h | h | h | h | h | h | h | h | h | h <;> grind
    grind
  have pairs : ∀ l : Line, (∀ v ∈ l.toList, v ≠ 0) → slide l = l → linePair l = false := by
    intro l hv hs
    simp only [Line.toList, List.mem_cons, List.not_mem_nil, or_false, forall_eq_or_imp,
      forall_eq] at hv
    exact (slide_fixed_iff l hv.1 hv.2.1 hv.2.2.1 hv.2.2.2).1 hs
  refine (isOver_iff b).2 ⟨fun h0 => full 0 h0 rfl, fun l hl => ?_, fun l hl => ?_⟩
  · refine pairs l (fun v hv => full v ?_) (h1 l hl).1
    rw [cells_eq, List.mem_flatMap]
    exact ⟨l, hl, hv⟩
  · refine pairs l (fun v hv => full v ?_) (h2 l hl).1
    have := (orient_perm .up b).mem_iff (a := v)
    simp only [Board.orient] at this
    rw [← this, cells_eq, List.mem_flatMap]
    exact ⟨l, hl, hv⟩

theorem over_is_final_proved : over_is_final := by
  intro s dir d h
  exact step_same s dir d (over_stuck s.board h dir)

theorem shift_tiles_valid (dir : Dir) (b : Board) (h : ∀ v ∈ tiles b.cells, IsTile v) :
    ∀ v ∈ tiles (shift dir b).cells, IsTile v := by
  have p1 : (tiles (shift dir b).cells).Perm (tiles ((Board.orient dir b).map slide).cells) :=
    (shift_perm dir b).filter _
  have p2 : (tiles (Board.orient dir b).cells).Perm (tiles b.cells) := (orient_perm dir b).filter _
  have h' : ∀ v ∈ tiles (Board.orient dir b).cells, IsTile v := fun v hv => h v (p2.mem_iff.1 hv)
  intro v hv
  rw [p1.mem_iff] at hv
  generalize Board.orient dir b = c at h' hv
  obtain ⟨r0, r1, r2, r3⟩ := c
  simp only [Board.cells, Board.map, tiles, List.filter_append, List.mem_append] at h' hv
  rcases hv with ((hv | hv) | hv) | hv
  · exact slide_tiles_valid r0 (fun w hw => h' w (Or.inl (Or.inl (Or.inl hw)))) v hv
  · exact slide_tiles_valid r1 (fun w hw => h' w (Or.inl (Or.inl (Or.inr hw)))) v hv
  · exact slide_tiles_valid r2 (fun w hw => h' w (Or.inl (Or.inr hw))) v hv
  · exact slide_tiles_valid r3 (fun w hw => h' w (Or.inr hw)) v hv

theorem step_valid (s : State) (dir : Dir) (d : Draw)
    (h : (∀ v ∈ tiles s.board.cells, IsTile v) ∧ s.score ≤ s.best) :
    (∀ v ∈ tiles (step s dir d).board.cells, IsTile v) ∧
      (step s dir d).score ≤ (step s dir d).best := by
  by_cases hs : shift dir s.board = s.board
  · rw [step_same s dir d hs]; exact h
  · constructor
    · intro v hv
      obtain ⟨i, w, _, _, h3, h4⟩ := step_adds_one_tile_proved s dir d hs
      rw [h4] at hv
      rcases mem_tiles_set _ _ _ _ hv with h' | rfl
      · exact shift_tiles_valid dir s.board h.1 v h'
      · exact isTile_two_four h3
    · rw [step_moved s dir d hs]
      simp only
      omega

theorem play_valid (ops : List (Dir × Draw)) : ∀ s : State,
    (∀ v ∈ tiles s.board.cells, IsTile v) ∧ s.score ≤ s.best →
    (∀ v ∈ tiles (play s ops).board.cells, IsTile v) ∧ (play s ops).score ≤ (play s ops).best := by
  induction ops with
  | nil => exact fun s h => h
  | cons op ops ih => exact fun s h => ih _ (step_valid s op.1 op.2 h)

theorem tiles_all (l : List Nat) (h : 0 ∉ l) : tiles l = l := by
  rw [tiles, List.filter_eq_self]
  intro a ha
  simp only [decide_eq_true_eq]
  exact fun e => h (e ▸ ha)

theorem room_of_few (b : Board) (h : (tiles b.cells).length < 16) : emptyCells b ≠ [] := by
  intro he
  rw [empty_iff] at he
  rw [tiles_all _ he] at h
  have hl : b.cells.length = 16 := rfl
  omega

theorem new_game_starts_right_proved : new_game_starts_right := by
  intro best d1 d2
  obtain ⟨i, v, _, h2, h3, h4⟩ := spawn_spec d1 Board.empty (by decide)
  have hv : v ≠ 0 := by omega
  have c1 : (tiles (spawn d1 Board.empty).cells).length = 1 := by
    rw [h4, tiles_set _ _ _ h2 hv]; rfl
  obtain ⟨j, w, _, k2, k3, k4⟩ := spawn_spec d2 _ (room_of_few (spawn d1 Board.empty) (by omega))
  have hw : w ≠ 0 := by omega
  have c2 : (tiles (spawn d2 (spawn d1 Board.empty)).cells).length = 2 := by
    rw [k4, tiles_set _ _ _ k2 hw, c1]
  refine ⟨c2, ?_, rfl, rfl, ?_⟩
  · intro x hx
    simp only [newGame] at hx
    rw [k4] at hx
    rcases mem_tiles_set _ _ _ _ hx with h | rfl
    · rw [h4] at h
      rcases mem_tiles_set _ _ _ _ h with h | rfl
      · have : tiles Board.empty.cells = [] := rfl
        simp [this] at h
      · exact h3
    · exact k3
  · cases ho : isOver (newGame best d1 d2).board with
    | false => rfl
    | true =>
      have := ((isOver_iff _).1 ho).1
      rw [← empty_iff] at this
      exact absurd this (room_of_few _ (by simp only [newGame]; omega))

theorem play_stays_valid_proved : play_stays_valid := by
  intro best d1 d2 ops
  obtain ⟨_, h2, h3, h4, _⟩ := new_game_starts_right_proved best d1 d2
  exact play_valid ops _ ⟨fun v hv => isTile_two_four (h2 v hv), by omega⟩

theorem best_is_highest_proved : best_is_highest := by
  intro s dir d h
  by_cases hs : shift dir s.board = s.board
  · rw [step_same s dir d hs]; omega
  · rw [step_moved s dir d hs]

theorem count_residue (n k : Nat) (hk : k < n) : ∀ m,
    ((List.range (n * m)).filter (fun r => r % n = k)).length = m
  | 0 => by simp
  | m + 1 => by
    have ih := count_residue n k hk m
    have one : ((List.range n).filter (fun i => (n * m + i) % n = k)).length = 1 := by
      have e : (List.range n).filter (fun i => (n * m + i) % n = k) =
          (List.range n).filter (fun i => i == k) := by
        apply List.filter_congr
        intro i hi
        rw [Nat.mul_add_mod, Nat.mod_eq_of_lt (List.mem_range.1 hi)]
        rfl
      rw [e, ← List.countP_eq_length_filter]
      exact List.nodup_range.count_of_mem (List.mem_range.2 hk)
    rw [Nat.mul_succ, List.range_add, List.filter_append, List.length_append, ih, List.filter_map,
      List.length_map]
    simpa [Function.comp_def] using one

theorem cells_are_equally_likely_proved : cells_are_equally_likely := by
  intro n k h1 h2 hk
  have hdiv : n * (cellRange / n) = cellRange := by
    have : ∀ n ∈ List.range 17, n = 0 ∨ n * (cellRange / n) = cellRange := by decide
    rcases this n (List.mem_range.2 (by omega)) with h | h
    · omega
    · exact h
  have := count_residue n k hk (cellRange / n)
  rw [hdiv] at this
  rw [this, Nat.mul_comm, hdiv]

theorem four_is_one_in_ten_proved : four_is_one_in_ten := by
  unfold four_is_one_in_ten; decide

theorem count_set : ∀ (l : List Nat) (i v : Nat), l[i]? = some 0 → v ≠ 2048 →
    (l.set i v).count 2048 = l.count 2048
  | [], i, v, h, _ => by simp at h
  | x :: xs, 0, v, h, hv => by simp at h; simp [h, hv]
  | x :: xs, i + 1, v, h, hv => by
    have := count_set xs i v (by simpa using h) hv
    simp [List.count_cons, this]

theorem new_2048_is_noticed_proved : new_2048_is_noticed := by
  intro s dir d h
  by_cases hs : shift dir s.board = s.board
  · rw [step_same s dir d hs] at h; omega
  · obtain ⟨i, v, _, h2, h3, h4⟩ := step_adds_one_tile_proved s dir d hs
    rw [h4, count_set _ _ _ h2 (by omega), (shift_perm dir s.board).count_eq,
      ← (orient_perm dir s.board).count_eq] at h
    unfold makes2048 shiftMerged
    generalize Board.orient dir s.board = c at h
    obtain ⟨r0, r1, r2, r3⟩ := c
    simp only [Board.cells, Board.map, List.count_append] at h
    have e0 := slide_count r0
    have e1 := slide_count r1
    have e2 := slide_count r2
    have e3 := slide_count r3
    rw [List.contains_iff_mem, ← List.count_pos_iff]
    simp only [Board.rows, List.flatMap_cons, List.flatMap_nil, List.append_nil, List.count_append]
    omega

end Dopa2048
