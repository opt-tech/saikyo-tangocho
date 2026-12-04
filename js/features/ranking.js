// ランキング（60秒タイムアタック）。
// 60秒で4択クイズに何問正解できるかを競い、この端末の中でランキングにする。
// サーバーを使わない決まりなので、ほかの人と競うときは同じ端末を回して、名前を入れて遊ぶ形にした。
// 下のナビは数に限りがある（スマホで7個まで）ので、ナビには並べず、ホームのカードから入る。
(function () {
  var el = VocabApp.el;
  var TIME_LIMIT = 60;      // 制限時間（秒）
  var RANK_SIZE = 10;       // ランキングに出す人数
  var HISTORY_SIZE = 100;   // 保存しておく挑戦の数。増え続けて端末の容量を圧迫しないよう上限を決める
  var NAME_MAX = 12;        // 名前の長さの上限。長すぎると表がスマホの幅からはみ出すため
  var SCORES_KEY = "ranking:scores"; // [{ name, score, wrong, deckId, deckTitle, at }]
  var NAME_KEY = "ranking:name";     // 前回入れた名前。毎回入れ直さなくて済むように覚えておく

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

  // まちがいの選択肢を3つ選ぶ。クイズ画面と同じ考え方（同じ単語帳 → 足りなければほかの単語帳）。
  // クイズのファイルは別の人が直すかもしれないので、関数を借りずにここに書いている。
  function pickWrongChoices(word, deck) {
    var picked = [];
    function addFrom(words) {
      shuffle(words).forEach(function (w) {
        if (picked.length >= 3) return;
        if (w.meaning === word.meaning || picked.indexOf(w.meaning) !== -1) return;
        picked.push(w.meaning);
      });
    }
    addFrom(deck.words);
    if (picked.length < 3) {
      VocabApp.decks.list().forEach(function (d) {
        if (d.id !== deck.id) addFrom(d.words);
      });
    }
    return picked;
  }

  // 保存データが壊れていたり、古い形だったりしても動くよう、使える行だけ取り出す
  function loadScores() {
    var list = VocabApp.storage.get(SCORES_KEY, []);
    if (!Array.isArray(list)) return [];
    return list.filter(function (s) {
      return s && typeof s === "object" && typeof s.score === "number";
    });
  }

  // 正解数が多い順。同点なら、まちがいが少ないほう → 先に出したほうを上にする
  function byRank(a, b) {
    if (a.score !== b.score) return b.score - a.score;
    var wa = a.wrong || 0;
    var wb = b.wrong || 0;
    if (wa !== wb) return wa - wb;
    return (a.at || 0) - (b.at || 0);
  }

  function ranked() {
    return loadScores().slice().sort(byRank);
  }

  function formatDate(time) {
    var d = new Date(time);
    if (isNaN(d.getTime())) return "";
    return (d.getMonth() + 1) + "/" + d.getDate() + " " + d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2);
  }

  function cleanName(name) {
    var n = String(name || "").trim().slice(0, NAME_MAX);
    return n || "名無し";
  }

  // ランキング表。highlightAt を渡すと、その時刻に出した記録に色を付ける（今出した記録がどこか分かるように）
  function rankTable(list, highlightAt) {
    if (!list.length) {
      return el("p", { class: "notice", text: "まだ記録がありません。最初の1位になろう！" });
    }
    return el("ol", { class: "ranking-list" }, list.slice(0, RANK_SIZE).map(function (s, i) {
      return el("li", { class: "ranking-row" + (s.at === highlightAt ? " is-mine" : "") }, [
        el("span", { class: "ranking-pos", text: (i + 1) + "位" }),
        el("span", { class: "ranking-who" }, [
          el("span", { class: "ranking-name", text: cleanName(s.name) }),
          el("span", { class: "ranking-sub", text: (s.deckTitle || "") + " " + formatDate(s.at) })
        ]),
        el("span", { class: "ranking-score", text: s.score + "問" })
      ]);
    }));
  }

  // ---------- ランキング画面（挑戦する前） ----------

  function renderTop(container) {
    container.appendChild(el("h2", { class: "page-title", text: "🏆 ランキング" }));
    container.appendChild(el("p", {
      class: "ranking-rule",
      text: TIME_LIMIT + "秒で何問正解できるかを競います。この端末で遊んだ人の記録が並びます。友達と端末を回して勝負しよう！"
    }));

    var input = el("input", {
      type: "text",
      name: "ranking-name",
      maxlength: String(NAME_MAX),
      placeholder: "例: たろう",
      autocomplete: "off",
      value: VocabApp.storage.get(NAME_KEY, "") || ""
    });
    container.appendChild(el("label", { class: "field" }, [
      el("span", { class: "field-label", text: "名前（" + NAME_MAX + "文字まで）" }),
      input
    ]));
    container.appendChild(el("button", {
      type: "button",
      class: "btn btn-primary ranking-start",
      text: "挑戦する",
      onclick: function () {
        // 名前は保存に失敗しても遊べるので、結果は見ない
        VocabApp.storage.set(NAME_KEY, input.value.trim().slice(0, NAME_MAX));
        VocabApp.navigate("ranking", { pick: true });
      }
    }));

    container.appendChild(el("h3", { class: "ranking-heading", text: "トップ" + RANK_SIZE }));
    container.appendChild(rankTable(ranked(), null));
  }

  // ---------- タイムアタック本番 ----------

  function renderGame(container, deck) {
    container.appendChild(el("h2", { class: "page-title", text: deck.title + "（" + TIME_LIMIT + "秒）" }));
    if (!deck.words.length) {
      container.appendChild(el("p", { class: "notice", text: "この単語帳にはまだ単語がありません。" }));
      container.appendChild(el("button", { type: "button", class: "btn", text: "単語帳を選び直す", onclick: function () { VocabApp.navigate("ranking", { pick: true }); } }));
      return;
    }

    var name = cleanName(VocabApp.storage.get(NAME_KEY, ""));
    var score = 0;
    var wrong = 0;
    var pool = [];
    var finished = false;
    var endAt = Date.now() + TIME_LIMIT * 1000;

    var timerEl = el("div", { class: "ranking-timer", "aria-live": "off" });
    var scoreEl = el("div", { class: "ranking-now" });
    var view = el("div");
    container.appendChild(el("div", { class: "ranking-bar" }, [timerEl, scoreEl]));
    container.appendChild(view);

    function updateBar() {
      // 端末の時計との差で残りを出す。setInterval だけで数えると、スマホが重いときに遅れるため
      var left = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
      timerEl.textContent = "残り " + left + " 秒";
      timerEl.classList.toggle("is-hurry", left <= 10);
      scoreEl.textContent = "正解 " + score + " 問";
      return left;
    }

    var timer = setInterval(function () {
      // 途中でほかの画面へ移ったら、記録せずにタイマーを止める（画面から消えたかどうかで判断する）
      if (!document.body.contains(view)) {
        clearInterval(timer);
        return;
      }
      if (updateBar() <= 0) finish();
    }, 200);

    function nextWord() {
      // 全部出し切ったら混ぜ直して続ける。単語が少ない単語帳でも60秒遊べるように
      if (!pool.length) pool = shuffle(deck.words);
      return pool.shift();
    }

    function showQuestion() {
      if (finished) return;
      view.textContent = "";
      var word = nextWord();
      var choices = shuffle([word.meaning].concat(pickWrongChoices(word, deck)));
      var answered = false;
      var buttons = choices.map(function (meaning) {
        return el("button", {
          type: "button",
          class: "ranking-choice",
          text: meaning,
          onclick: function () { choose(meaning); }
        });
      });

      function choose(meaning) {
        if (answered || finished) return;
        answered = true;
        var correct = meaning === word.meaning;
        if (correct) score++;
        else wrong++;
        // ホームの正答率にも入るよう、クイズと同じく学習記録に残す
        VocabApp.records.add({ wordId: word.id, deckId: deck.id, correct: correct });
        buttons.forEach(function (b, i) {
          b.disabled = true;
          if (choices[i] === word.meaning) b.classList.add("is-correct");
          else if (choices[i] === meaning) b.classList.add("is-wrong");
        });
        updateBar();
        // 時間を競うので、答え合わせは一瞬だけ見せてすぐ次へ。まちがえたときは正解を読めるよう少し長めにする
        setTimeout(showQuestion, correct ? 350 : 900);
      }

      view.appendChild(el("div", { class: "ranking-term", lang: "en", text: word.term }));
      view.appendChild(el("div", { class: "ranking-choices" }, buttons));
    }

    function finish() {
      if (finished) return;
      finished = true;
      clearInterval(timer);
      var entry = { name: name, score: score, wrong: wrong, deckId: deck.id, deckTitle: deck.title, at: Date.now() };
      var list = loadScores();
      var bestBefore = list.filter(function (s) { return cleanName(s.name) === name; })
        .reduce(function (m, s) { return Math.max(m, s.score); }, -1);
      list.push(entry);
      // 上限を超えたら、ランキングに残らない記録から消す（上位の記録は消さない）
      if (list.length > HISTORY_SIZE) list = list.sort(byRank).slice(0, HISTORY_SIZE);
      var saved = VocabApp.storage.set(SCORES_KEY, list);
      var all = ranked();
      var pos = 0;
      all.forEach(function (s, i) { if (s.at === entry.at && s.name === entry.name) pos = i + 1; });

      view.textContent = "";
      timerEl.textContent = "終了！";
      timerEl.classList.remove("is-hurry");
      view.appendChild(el("p", { class: "ranking-result", text: score + " 問 正解" }));
      var lines = [name + " さんは " + (pos ? pos + " 位" : "ランク外") + "（全 " + all.length + " 回中）"];
      if (bestBefore >= 0 && score > bestBefore) lines.push("自己ベスト更新！（前回までの最高 " + bestBefore + " 問）");
      if (!saved) lines.push("記録を保存できませんでした。");
      lines.forEach(function (t) {
        view.appendChild(el("p", { class: "ranking-result-message", text: t }));
      });
      view.appendChild(el("div", { class: "btn-row" }, [
        el("button", { type: "button", class: "btn btn-primary", text: "もう一度", onclick: function () { VocabApp.navigate("ranking", { deck: deck.id }); } }),
        el("button", { type: "button", class: "btn", text: "ランキングへ", onclick: function () { VocabApp.navigate("ranking"); } })
      ]));
      view.appendChild(el("h3", { class: "ranking-heading", text: "トップ" + RANK_SIZE }));
      view.appendChild(rankTable(all, saved ? entry.at : null));
    }

    updateBar();
    showQuestion();
  }

  VocabApp.registerFeature({
    id: "ranking",
    title: "ランキング",
    icon: "🏆",
    order: 60,
    nav: false,
    css: `
      .ranking-rule {
        margin: 0 0 var(--space);
      }
      .ranking-start {
        width: 100%;
        margin-bottom: var(--space);
      }
      .ranking-heading {
        font-size: var(--font-size-base);
        margin: var(--space) 0 8px;
      }
      .ranking-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ranking-row {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 10px 12px;
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: var(--radius);
      }
      .ranking-row.is-mine {
        border: 2px solid var(--color-primary);
      }
      .ranking-pos {
        font-weight: bold;
        min-width: 3em;
      }
      .ranking-who {
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
      }
      .ranking-name {
        font-weight: bold;
        overflow-wrap: anywhere;
      }
      .ranking-sub {
        color: var(--color-muted);
        font-size: 14px;
      }
      .ranking-score {
        font-weight: bold;
        color: var(--color-primary);
        white-space: nowrap;
      }
      .ranking-bar {
        display: flex;
        justify-content: space-between;
        font-weight: bold;
        font-size: var(--font-size-large);
        margin-bottom: 8px;
      }
      .ranking-timer.is-hurry {
        color: var(--color-bad);
      }
      .ranking-term {
        font-size: var(--font-size-huge);
        font-weight: bold;
        text-align: center;
        margin: 12px 0 var(--space);
        overflow-wrap: anywhere;
      }
      .ranking-choices {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      /* クイズ画面と同じ見た目にしているが、クイズのファイルに頼らないよう、ここにも書いておく */
      .ranking-choice {
        width: 100%;
        min-height: 52px;
        padding: 10px var(--space);
        border: 2px solid var(--color-border);
        border-radius: var(--radius);
        background: var(--color-surface);
        text-align: left;
        cursor: pointer;
      }
      .ranking-choice:disabled {
        cursor: default;
        color: var(--color-text);
      }
      .ranking-choice.is-correct {
        border-color: var(--color-good);
        background: var(--color-good-bg);
        font-weight: bold;
      }
      .ranking-choice.is-wrong {
        border-color: var(--color-bad);
        background: var(--color-bad-bg);
      }
      .ranking-result {
        font-size: var(--font-size-huge);
        font-weight: bold;
        text-align: center;
        color: var(--color-primary);
        margin: var(--space) 0 8px;
      }
      .ranking-result-message {
        text-align: center;
        margin: 0 0 8px;
      }
      .ranking-card-best {
        margin: 4px 0 12px;
      }
      .ranking-card .btn {
        width: 100%;
      }
    `,
    render: function (container, params) {
      if (params.deck) {
        var deck = VocabApp.decks.get(params.deck);
        if (deck) {
          renderGame(container, deck);
          return;
        }
      }
      if (params.pick) {
        VocabApp.deckPicker(container, "ranking", { title: "どの単語帳で挑戦する？" });
        return;
      }
      renderTop(container);
    }
  });

  // ホームから入れるように、1位の記録と入口のボタンを出す
  VocabApp.registerHomeCard({
    id: "ranking",
    order: 60,
    render: function (container) {
      var top = ranked()[0];
      container.appendChild(el("div", { class: "notice ranking-card" }, [
        el("div", { class: "list-button-title", text: "🏆 " + TIME_LIMIT + "秒タイムアタック" }),
        el("p", {
          class: "ranking-card-best",
          text: top ? "いまの1位: " + cleanName(top.name) + "（" + top.score + "問）" : "まだ記録がありません"
        }),
        el("button", { type: "button", class: "btn btn-primary", text: "ランキングを見る", onclick: function () { VocabApp.navigate("ranking"); } })
      ]));
    }
  });
})();
