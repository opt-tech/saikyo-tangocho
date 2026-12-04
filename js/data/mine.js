// 利用者が自分の単語を足すための単語帳。最初は空。
// 「追加」の画面で足した単語は、この単語帳に入る（保存先はその端末の localStorage）。
VocabApp.registerDeck({
  id: "mine",
  title: "じぶんの単語帳",
  order: 90,
  words: []
});
