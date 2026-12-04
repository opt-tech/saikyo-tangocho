// 単語帳の一覧と、1冊の中身（単語・意味・例文）を見る画面。
// 単語帳を選ぶ前は一覧、選んだあと（params.deck があるとき）は中身を出す。
(function () {
  var el = VocabApp.el;

  VocabApp.registerFeature({
    id: "decks",
    title: "単語帳",
    icon: "📚",
    order: 10,
    css: `
      .deck-header {
        margin-bottom: var(--space);
      }
      .deck-count {
        color: var(--color-muted);
        margin: 0;
      }
      .deck-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .deck-word {
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: var(--radius);
        padding: 12px var(--space);
      }
      .deck-word-term {
        font-size: var(--font-size-large);
        font-weight: bold;
      }
      .deck-word-reading {
        color: var(--color-muted);
      }
      .deck-word-example {
        margin-top: 6px;
      }
      .deck-word-example-ja {
        color: var(--color-muted);
      }
    `,
    render: function (container, params) {
      var deck = params.deck ? VocabApp.decks.get(params.deck) : null;
      if (!deck) {
        VocabApp.deckPicker(container, "decks", { title: "単語帳の一覧" });
        return;
      }

      container.appendChild(el("button", {
        type: "button",
        class: "btn btn-plain",
        text: "← 単語帳の一覧",
        onclick: function () { VocabApp.navigate("decks"); }
      }));
      container.appendChild(el("div", { class: "deck-header" }, [
        el("h2", { class: "page-title", text: deck.title }),
        el("p", { class: "deck-count", text: deck.words.length + " 語" })
      ]));

      if (!deck.words.length) {
        container.appendChild(el("p", { class: "notice", text: "まだ単語がありません。下の「追加」から足せます。" }));
        return;
      }
      container.appendChild(el("ul", { class: "deck-list" }, deck.words.map(function (w) {
        return el("li", { class: "deck-word" }, [
          el("div", { class: "deck-word-term", lang: "en", text: w.term }),
          // 読み方（カタカナと発音記号）。ない単語（利用者が足した単語など）は出さない
          (w.kana || w.ipa) ? el("div", { class: "deck-word-reading", text: [w.kana, w.ipa ? "/" + w.ipa + "/" : ""].filter(Boolean).join("　") }) : null,
          el("div", { class: "deck-word-meaning", text: w.meaning }),
          w.example ? el("div", { class: "deck-word-example", lang: "en", text: w.example }) : null,
          w.exampleJa ? el("div", { class: "deck-word-example-ja", text: w.exampleJa }) : null
        ]);
      })));
    }
  });
})();
