// 4択クイズ。英単語を見て、正しい意味を4つの中から選ぶ。10問解くとスコアを出す。
// 1問答えるごとに学習記録に残す（途中でやめても、そこまでの記録はホームの正答率に入る）。
(function () {
  var el = VocabApp.el;
  var QUESTION_COUNT = 10;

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

  // 意味（日本語）の終わり方から品詞を見分ける。
  // 単語のデータに品詞の項目はなく、利用者が足した単語にも無いので、意味の文字から推測する。
  // 「公開する（デプロイする）」「試験する、テスト」のように補足や言いかえが付くことがあるので、
  // かっこの中を消し、「、」の前の最初の意味だけで判断する。
  function guessPartOfSpeech(meaning) {
    var m = String(meaning || "").replace(/[（(][^）)]*[）)]/g, "").split(/[、,，]/)[0].trim();
    // 「責任がある」「新しい」「便利な」は形容詞あつかい。「〜ある」は動詞の判定より先に見る
    if (/(ある|い|な|的)$/.test(m)) return "adjective";
    // 「応募する」「直す」「昇進させる」のように、ひらがなのウ段で終わるものは動詞
    if (/[うくぐすずつぬぶむる]$/.test(m)) return "verb";
    return "noun";
  }

  // まちがいの選択肢を3つ選ぶ。品詞がばらばらだと、品詞だけで正解がわかってしまうので、
  // まず正解と同じ品詞の意味を、同じ単語帳 → ほかの単語帳の順に選ぶ。
  // それでも足りないとき（自分の単語帳に数語しかないときなど）は、品詞を問わずに選ぶ。
  function pickWrongChoices(word, deck) {
    var picked = [];
    var pos = guessPartOfSpeech(word.meaning);
    var otherWords = [];
    VocabApp.decks.list().forEach(function (d) {
      if (d.id !== deck.id) otherWords = otherWords.concat(d.words);
    });
    function addFrom(words, samePosOnly) {
      shuffle(words).forEach(function (w) {
        if (picked.length >= 3) return;
        if (w.meaning === word.meaning || picked.indexOf(w.meaning) !== -1) return;
        if (samePosOnly && guessPartOfSpeech(w.meaning) !== pos) return;
        picked.push(w.meaning);
      });
    }
    addFrom(deck.words, true);
    addFrom(otherWords, true);
    addFrom(deck.words, false);
    addFrom(otherWords, false);
    return picked;
  }

  VocabApp.registerFeature({
    id: "quiz",
    title: "クイズ",
    icon: "✏️",
    order: 30,
    css: `
      .quiz-progress {
        color: var(--color-muted);
        margin: 0;
      }
      .quiz-term {
        font-size: var(--font-size-huge);
        font-weight: bold;
        text-align: center;
        margin: 12px 0 4px;
      }
      .quiz-question {
        text-align: center;
        color: var(--color-muted);
        margin: 0 0 var(--space);
      }
      .quiz-choices {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-bottom: var(--space);
      }
      .quiz-choice {
        width: 100%;
        min-height: 52px;
        padding: 10px var(--space);
        border: 2px solid var(--color-border);
        border-radius: var(--radius);
        background: var(--color-surface);
        text-align: left;
        cursor: pointer;
      }
      .quiz-choice:disabled {
        cursor: default;
        color: var(--color-text);
      }
      .quiz-choice.is-correct {
        border-color: var(--color-good);
        background: var(--color-good-bg);
        font-weight: bold;
      }
      .quiz-choice.is-wrong {
        border-color: var(--color-bad);
        background: var(--color-bad-bg);
      }
      .quiz-feedback {
        margin: 0 0 var(--space);
      }
      .quiz-feedback-title {
        font-weight: bold;
        font-size: var(--font-size-large);
      }
      .quiz-feedback-title.is-correct {
        color: var(--color-good);
      }
      .quiz-feedback-title.is-wrong {
        color: var(--color-bad);
      }
      .quiz-example-ja {
        color: var(--color-muted);
      }
      .quiz-next {
        width: 100%;
      }
      .quiz-score {
        font-size: var(--font-size-huge);
        font-weight: bold;
        text-align: center;
        color: var(--color-primary);
        margin: var(--space) 0;
      }
      .quiz-score-message {
        text-align: center;
        margin: 0 0 var(--space);
      }
    `,
    render: function (container, params) {
      var deck = params.deck ? VocabApp.decks.get(params.deck) : null;
      if (!deck) {
        VocabApp.deckPicker(container, "quiz");
        return;
      }
      if (!deck.words.length) {
        container.appendChild(el("p", { class: "notice", text: "この単語帳にはまだ単語がありません。" }));
        container.appendChild(el("button", { type: "button", class: "btn", text: "単語帳を選び直す", onclick: function () { VocabApp.navigate("quiz"); } }));
        return;
      }

      // 単語が10語より少ない単語帳では、ある分だけ出題する
      var questions = shuffle(deck.words).slice(0, QUESTION_COUNT);
      var index = 0;
      var score = 0;
      var view = el("div");
      container.appendChild(el("h2", { class: "page-title", text: deck.title }));
      container.appendChild(view);

      function showQuestion() {
        view.textContent = "";
        if (index >= questions.length) {
          showScore();
          return;
        }
        var word = questions[index];
        var choices = shuffle([word.meaning].concat(pickWrongChoices(word, deck)));
        var answered = false;
        var feedback = el("div", { class: "quiz-feedback", "aria-live": "polite" });
        var buttons = choices.map(function (meaning) {
          return el("button", {
            type: "button",
            class: "quiz-choice",
            text: meaning,
            onclick: function () { choose(meaning); }
          });
        });

        function choose(meaning) {
          if (answered) return;
          answered = true;
          var correct = meaning === word.meaning;
          if (correct) score++;
          VocabApp.records.add({ wordId: word.id, deckId: deck.id, correct: correct });

          buttons.forEach(function (b, i) {
            b.disabled = true;
            if (choices[i] === word.meaning) b.classList.add("is-correct");
            else if (choices[i] === meaning) b.classList.add("is-wrong");
          });
          feedback.appendChild(el("div", {
            class: "quiz-feedback-title " + (correct ? "is-correct" : "is-wrong"),
            text: correct ? "正解！" : "ざんねん… 正解は「" + word.meaning + "」"
          }));
          if (word.example) feedback.appendChild(el("div", { lang: "en", text: word.example }));
          if (word.exampleJa) feedback.appendChild(el("div", { class: "quiz-example-ja", text: word.exampleJa }));

          var last = index === questions.length - 1;
          view.appendChild(el("button", {
            type: "button",
            class: "btn btn-primary quiz-next",
            text: last ? "結果を見る" : "次の問題へ",
            onclick: function () {
              index++;
              showQuestion();
            }
          }));
        }

        view.appendChild(el("p", { class: "quiz-progress", text: "第 " + (index + 1) + " 問 / " + questions.length + " 問" }));
        view.appendChild(el("div", { class: "quiz-term", lang: "en", text: word.term }));
        view.appendChild(el("p", { class: "quiz-question", text: "正しい意味はどれ？" }));
        view.appendChild(el("div", { class: "quiz-choices" }, buttons));
        view.appendChild(feedback);
      }

      function showScore() {
        var total = questions.length;
        var message = score === total ? "全問正解！すごい！" : score >= total * 0.7 ? "よくできました！" : "もう一度やってみよう！";
        view.appendChild(el("p", { class: "quiz-score", text: total + " 問中 " + score + " 問 正解" }));
        view.appendChild(el("p", { class: "quiz-score-message", text: message }));
        view.appendChild(el("div", { class: "btn-row" }, [
          el("button", { type: "button", class: "btn btn-primary", text: "もう一度", onclick: function () { VocabApp.navigate("quiz", { deck: deck.id }); } }),
          el("button", { type: "button", class: "btn", text: "単語帳を選び直す", onclick: function () { VocabApp.navigate("quiz"); } })
        ]));
      }

      showQuestion();
    }
  });
})();
