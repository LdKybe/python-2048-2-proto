# QA index: dopa2048

<!-- Made by sdd_qa.py from the question files. Do not edit: change the question's file and run it again. -->

| Question | Status | Decision, or what is being decided | Affects |
|---|---|---|---|
| Q-01 | settled | ゲームの計算をする Python は、ブラウザーの中で動かす。 | brief: Approach; requirements 1.3 |
| Q-02 | settled | URL を知っていれば誰でも、どこからでも遊べるように公開する。 | requirements 1.1 |
| Q-03 | settled | ゲームの基本ルールは、元の 2048 と同じにする。 | requirements 2.1, 2.5-2.11, 3.2, 3.3, 4.3-4.5, 4.9, Out of scope |
| Q-04 | settled | タイルは、PC では矢印キー、WASD キー、マウスのドラッグで、スマートフォンではスワイプで動かす。 | requirements 2.2-2.4 |
| Q-05 | settled | 2048 を作ったあとは、短い演出だけを出し、止めずに続ける。 | requirements 4.1, 4.2 |
| Q-06 | settled | 見た目は、暗い背景に、光るネオン色のタイルにする。 | requirements 5.2, 5.3 |
| Q-07 | settled | 合体したときの演出は、数字が大きいほど派手にする。 | requirements 5.4-5.6 |
| Q-08 | settled | 途中で最初からやり直すときに確認の画面を出し、続きから遊べる機能と 1 手戻せる機能は付けない。 | requirements 1.6, 4.6-4.8, Out of scope |
| Q-09 | settled | オンとオフを切り替えられる効果音を付け、振動と結果の共有は付けない。 | requirements 6.1, 6.2, 6.4, 6.5, Out of scope |
| Q-10 | settled | ベストスコアは、遊んだ端末のブラウザーに保存する。 | requirements 1.1, 3.4, 3.5, Out of scope |
| Q-11 | settled | 画面の言語は、日本語だけにする。 | requirements 4.3, 5.7, Out of scope |
| Q-12 | settled | 効果音は、最初からオンにする。 | requirements 6.1, 6.3-6.6 |
| Q-13 | settled | 読み込みに失敗したら、案内と「もう一度読み込む」ボタンを出し、通信なしで遊べる機能は付けない。 | requirements 1.4, 1.5, Out of scope |
