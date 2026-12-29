# dopa2048: current requirements

Revision: 1
Next number: 7

## R-1: 開いて遊び始める
_From: dopa2048 requirement 1_
**Objective:** As a プレイヤー, I want URL を開くだけで遊び始めたい, so that PC でもスマートフォンでもすぐに楽しめる
#### Acceptance Criteria
1. The dopa2048 shall インターネット上の URL を開いた人なら誰でも、ログインせずに遊べるようにする (Q-02, Q-10)
2. The dopa2048 shall PC のブラウザーとスマートフォンのブラウザーの両方で遊べるようにする (brief)
3. While ゲームの準備ができていない間, the dopa2048 shall 読み込み中の画面を表示する (Q-01)
4. If 読み込みに失敗した, then the dopa2048 shall 失敗したことを伝える案内と「もう一度読み込む」ボタンを表示する (Q-13)
5. When 「もう一度読み込む」ボタンが押された, the dopa2048 shall 読み込みをやり直す (Q-13)
6. When 読み込みが完了した, the dopa2048 shall 新しいゲームを始める (brief, Q-08)

## R-2: タイルを動かして合体させる
_From: dopa2048 requirement 2_
**Objective:** As a プレイヤー, I want 元の 2048 と同じルールでタイルを動かしたい, so that 知っている遊び方のまま 2048 を目指せる
#### Acceptance Criteria
1. When 新しいゲームが始まった, the dopa2048 shall 4×4 マスの盤に、タイルを 2 枚置く (Q-03)
2. When PC で矢印キーか WASD キーが押された, the dopa2048 shall そのキーの向きにタイルを動かす (Q-04)
3. When PC でマウスのドラッグが行われた, the dopa2048 shall ドラッグの向きにタイルを動かす (Q-04)
4. When スマートフォンでスワイプが行われた, the dopa2048 shall スワイプの向きにタイルを動かす (Q-04)
5. When タイルを動かす操作が行われた, the dopa2048 shall すべてのタイルを、その向きに、盤の端かほかのタイルに当たるまで動かす (Q-03)
6. When 動かした向きで、同じ数字のタイルどうしが当たった, the dopa2048 shall 2 枚を、数字が 2 倍の 1 枚のタイルに合体させる (brief, Q-03)
7. When 1 回の操作で、合体の組み合わせが 2 通り以上ある, the dopa2048 shall 動かす先の端に近いタイルから順に合体させる (Q-03)
8. The dopa2048 shall 合体してできたタイルを、同じ操作の中でもう一度合体させない (Q-03)
9. When 操作によって 1 枚以上のタイルが動いたか合体した, the dopa2048 shall 空いているマスから均等な確率で選んだ 1 マスに、タイルを 1 枚増やす (Q-03)
10. The dopa2048 shall 新しく置くタイルの数字を、90% の確率で 2、10% の確率で 4 にする (Q-03)
11. If 操作してもどのタイルも動かず、合体もしない, then the dopa2048 shall 盤とスコアを変えず、タイルも増やさない (Q-03)

## R-3: スコアとベストスコア
_From: dopa2048 requirement 3_
**Objective:** As a プレイヤー, I want 今のスコアとこれまでのベストスコアを見たい, so that 自分の記録に挑戦できる
#### Acceptance Criteria
1. The dopa2048 shall 遊んでいる画面に、スコアとベストスコアを表示する (brief)
2. When 新しいゲームが始まった, the dopa2048 shall スコアを 0 にする (Q-03)
3. When タイルが合体した, the dopa2048 shall 合体してできた数字をスコアに加える (Q-03)
4. When スコアがベストスコアを超えた, the dopa2048 shall ベストスコアをそのスコアに更新し、遊んでいる端末のブラウザーに保存する (brief, Q-10)
5. When 同じ端末の同じブラウザーで再び開かれた, the dopa2048 shall 保存したベストスコアを表示する (Q-10)

## R-4: 2048 の達成、終了、やり直し
_From: dopa2048 requirement 4_
**Objective:** As a プレイヤー, I want 2048 のタイルを作ったあともゲームを続け、いつでも最初からやり直したい, so that 流れを止めずに高いスコアを目指せる
#### Acceptance Criteria
1. When 2048 のタイルができた, the dopa2048 shall 達成を祝う短い演出を表示する (Q-05)
2. While 達成を祝う演出が表示されている間, the dopa2048 shall タイルを動かす操作を受け付け、ゲームを続ける (Q-05)
3. When 空いているマスがなくなり、隣り合う同じ数字のタイルもなくなった, the dopa2048 shall ゲームを終え、終了の案内を表示する (Q-03, Q-11)
4. While ゲームが終わっている間, the dopa2048 shall タイルを動かす操作をされても、盤とスコアを変えない (Q-03)
5. The dopa2048 shall ゲームの途中でも終了後でも、最初からやり直す操作ができるようにする (Q-03)
6. When ゲームの途中で、最初からやり直す操作が行われた, the dopa2048 shall やり直してよいかを確認する画面を表示する (Q-08)
7. When 確認の画面で、やり直すことが選ばれた, the dopa2048 shall 新しいゲームを始める (Q-08)
8. When 確認の画面で、やり直さないことが選ばれた, the dopa2048 shall 盤とスコアを変えずに、元のゲームに戻る (Q-08)
9. When ゲームの終了後に、最初からやり直す操作が行われた, the dopa2048 shall 新しいゲームを始める (Q-03)

## R-5: 見た目、演出、言語
_From: dopa2048 requirement 5_
**Objective:** As a プレイヤー, I want 独自のデザインと、合体するたびの気持ちよい演出を楽しみたい, so that ほかの 2048 にはない爽快さを味わえる
#### Acceptance Criteria
1. The dopa2048 shall 画面に「dopa2048」という名前を表示する (brief)
2. The dopa2048 shall 暗い背景と、光るネオン色のタイルによる独自のデザインで表示する (brief, Q-06)
3. The dopa2048 shall PC とスマートフォンのどちらの画面でも、タイルの数字を読みやすく表示する (brief, Q-06)
4. When タイルが合体した, the dopa2048 shall 合体してできた数字が大きいほど派手な、光や粒の演出を表示する (Q-07)
5. When 合体してできたタイルの数字が特に大きい, the dopa2048 shall 画面を少し揺らす (Q-07)
6. While 端末で「動きを減らす」設定が有効な間, the dopa2048 shall 画面を揺らさない (Q-07)
7. The dopa2048 shall ゲームの名前を除き、画面の文字を日本語で表示する (Q-11)

## R-6: 効果音
_From: dopa2048 requirement 6_
**Objective:** As a プレイヤー, I want 合体したときに音を聞き、必要なときは消したい, so that 手応えを楽しみながら、静かな場所でも遊べる
#### Acceptance Criteria
1. While 効果音がオンの間, when タイルが合体した, the dopa2048 shall 効果音を鳴らす (Q-09, Q-12)
2. While 効果音がオフの間, the dopa2048 shall 効果音を鳴らさない (Q-09)
3. When その端末のブラウザーで初めて開かれた, the dopa2048 shall 効果音をオンにしておく (Q-12)
4. The dopa2048 shall 遊んでいる画面に、効果音のオンとオフを切り替えるボタンをいつも表示する (Q-09, Q-12)
5. When 切り替えるボタンが押された, the dopa2048 shall 効果音のオンとオフを切り替え、その設定を端末のブラウザーに保存する (Q-09, Q-12)
6. When 同じ端末の同じブラウザーで再び開かれた, the dopa2048 shall 保存した設定で効果音のオンとオフを決める (Q-12)

## Change History
| Revision | Spec | Added | Replaced | Removed |
|---|---|---|---|---|
| 1 | dopa2048 | R-1, R-2, R-3, R-4, R-5, R-6 | - | - |
