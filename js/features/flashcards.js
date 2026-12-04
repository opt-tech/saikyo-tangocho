// カード。表に英単語、タップでめくると意味と例文が出る。
// めくったあとに「簡単／難しい／覚えた」を押すと学習記録に残し、次のカードへ進む。
(function () {
  var el = VocabApp.el;

  // 毎回同じ順番だと順番で覚えてしまうので、カードを混ぜる（フィッシャー–イェーツのシャッフル）
  function shuffle(list) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }

  // 読み方（カタカナと発音記号）。どちらもない単語（利用者が足した単語など）は何も出さない。
  // 読めないと覚えにくいので、めくる前の表に出す。
  function reading(word) {
    var parts = [];
    if (word.kana) parts.push(word.kana);
    if (word.ipa) parts.push("/" + word.ipa + "/");
    if (!parts.length) return null;
    return el("span", { class: "flash-reading", text: parts.join("　") });
  }

  VocabApp.registerFeature({
    id: "flashcards",
    title: "カード",
    icon: "🃏",
    order: 20,
    css: `
      .flash-progress {
        color: var(--color-muted);
        margin: 0 0 8px;
      }
      .flash-card {
        width: 100%;
        min-height: 260px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 12px;
        padding: 24px var(--space);
        margin-bottom: var(--space);
        border: 2px solid var(--color-border);
        border-radius: var(--radius);
        background: var(--color-surface);
        cursor: pointer;
        text-align: center;
      }
      .flash-card.is-flipped {
        border-color: var(--color-primary);
      }
      /* めくるアニメーション。横に90度回して真横を向いた（見えない）瞬間に表と裏を入れ替え、
         また正面に戻す。表と裏を重ねて裏返す作り方より、今のカードの作りを変えずに済む */
      .flash-card.is-flipping {
        animation: flash-flip 0.4s ease-in-out;
      }
      @keyframes flash-flip {
        0% { transform: perspective(800px) rotateY(0deg); }
        50% { transform: perspective(800px) rotateY(90deg); }
        100% { transform: perspective(800px) rotateY(0deg); }
      }
      /* 端末の設定で「動きを減らす」にしている人には、酔わないようアニメーションを出さない */
      @media (prefers-reduced-motion: reduce) {
        .flash-card.is-flipping {
          animation: none;
        }
      }
      .flash-term {
        display: block;
        font-size: var(--font-size-huge);
        font-weight: bold;
      }
      .flash-reading {
        display: block;
        color: var(--color-muted);
      }
      .flash-hint {
        display: block;
        color: var(--color-muted);
      }
      .flash-back {
        display: block;
      }
      .flash-meaning {
        display: block;
        font-size: var(--font-size-large);
        font-weight: bold;
        color: var(--color-primary);
      }
      .flash-example {
        display: block;
        margin-top: 8px;
      }
      .flash-example-ja {
        display: block;
        color: var(--color-muted);
      }
      .flash-result {
        font-size: var(--font-size-large);
        margin: 0 0 var(--space);
      }
    `,
    render: function (container, params) {
      var deck = params.deck ? VocabApp.decks.get(params.deck) : null;
      if (!deck) {
        VocabApp.deckPicker(container, "flashcards");
        return;
      }
      if (!deck.words.length) {
        container.appendChild(el("p", { class: "notice", text: "この単語帳にはまだ単語がありません。" }));
        container.appendChild(el("button", { type: "button", class: "btn", text: "単語帳を選び直す", onclick: function () { VocabApp.navigate("flashcards"); } }));
        return;
      }

      var cards = shuffle(deck.words);
      var index = 0;
      // 3つのボタンが押された回数。結果画面で見せる
      var counts = { easy: 0, hard: 0, known: 0 };
      var view = el("div");
      container.appendChild(el("h2", { class: "page-title", text: deck.title }));
      container.appendChild(view);

      function showCard() {
        view.textContent = "";
        if (index >= cards.length) {
          showResult();
          return;
        }
        var word = cards[index];
        var hint = el("span", { class: "flash-hint", text: "タップで意味を見る" });
        var back = el("span", { class: "flash-back", hidden: true }, [
          el("span", { class: "flash-meaning", text: word.meaning }),
          word.example ? el("span", { class: "flash-example", lang: "en", text: word.example }) : null,
          word.exampleJa ? el("span", { class: "flash-example-ja", text: word.exampleJa }) : null
        ]);
        // 意味を見る前に「覚えた」を押せないよう、ボタンはめくってから出す
        var actions = el("div", { class: "btn-row", hidden: true }, [
          el("button", { type: "button", class: "btn", text: "簡単", onclick: function () { answer(word, "easy"); } }),
          el("button", { type: "button", class: "btn btn-bad", text: "難しい", onclick: function () { answer(word, "hard"); } }),
          el("button", { type: "button", class: "btn btn-good", text: "覚えた", onclick: function () { answer(word, "known"); } })
        ]);
        // アニメーション中にもう一度タップされると表裏がずれるので、終わるまで受け付けない
        var flipping = false;
        var card = el("button", {
          type: "button",
          class: "flash-card",
          onclick: function () {
            if (flipping) return;
            // 動きを減らす設定ならアニメーションなしで、すぐにめくる
            if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
              flip();
              return;
            }
            flipping = true;
            card.classList.add("is-flipping");
            // 0.4秒のアニメーションのちょうど半分（真横を向いた瞬間）で中身を入れ替える
            setTimeout(flip, 200);
            setTimeout(function () {
              card.classList.remove("is-flipping");
              flipping = false;
            }, 400);
          }
        }, [el("span", { class: "flash-term", lang: "en", text: word.term }), reading(word), hint, back]);

        function flip() {
          var flipped = card.classList.toggle("is-flipped");
          back.hidden = !flipped;
          hint.hidden = flipped;
          actions.hidden = false;
        }

        view.appendChild(el("p", { class: "flash-progress", text: (index + 1) + " / " + cards.length + " 枚目" }));
        view.appendChild(card);
        view.appendChild(actions);
      }

      // level は "easy"（簡単）/ "hard"（難しい）/ "known"（覚えた）。
      // ホームの正答率などは今までどおり correct（true/false）を見ているので、
      // 「難しい」だけを false（前の「まだ」と同じ）、ほかの2つを true として残す。
      // 3つの区別は新しく足した level に入れる（古い記録には level がないが、それで困る画面はない）。
      function answer(word, level) {
        VocabApp.records.add({ wordId: word.id, deckId: deck.id, correct: level !== "hard", level: level });
        counts[level]++;
        index++;
        showCard();
      }

      function showResult() {
        view.appendChild(el("p", { class: "flash-result", text: "おつかれさま！ 簡単 " + counts.easy + " 語・難しい " + counts.hard + " 語・覚えた " + counts.known + " 語" }));
        view.appendChild(el("div", { class: "btn-row" }, [
          el("button", { type: "button", class: "btn btn-primary", text: "もう一度", onclick: function () { VocabApp.navigate("flashcards", { deck: deck.id }); } }),
          el("button", { type: "button", class: "btn", text: "単語帳を選び直す", onclick: function () { VocabApp.navigate("flashcards"); } })
        ]));
      }

      showCard();
    }
  });
})();
