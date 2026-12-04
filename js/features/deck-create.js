// 新しい単語帳を作る。名前を入れると空の単語帳ができ、「追加」や「CSV登録」でそこに単語を足せる。
// 下のナビは7個までしか並べられないので画面はナビに出さず（nav: false）、ホームのカードから入る。
(function () {
  var el = VocabApp.el;
  var FEATURE_ID = "deck-create";
  // 作った単語帳の一覧（id と名前だけ）。単語そのものは土台の VocabApp.decks が vocab:decks に保存する。
  var STORE_KEY = FEATURE_ID + ":decks";
  // 最初からある単語帳より後ろに並べたいので、order を大きめの数から始める
  var ORDER_START = 1000;

  // 保存データが壊れていても動くよう、形の合わないものは捨てて読む
  function loadMyDecks() {
    var list = VocabApp.storage.get(STORE_KEY, []);
    if (!Array.isArray(list)) return [];
    return list.filter(function (d) {
      return d && typeof d.id === "string" && typeof d.title === "string";
    });
  }

  // 土台は「registerDeck された単語帳」にだけ単語を足せる。
  // だから作った単語帳は、起動のたびに（このファイルが読み込まれたときに）空の単語帳として登録し直す。
  // 単語は土台が vocab:decks に単語帳 id ごとに保存しているので、登録し直せば前に足した単語も戻ってくる。
  function register(deck, index) {
    VocabApp.registerDeck({ id: deck.id, title: deck.title, order: ORDER_START + index, words: [] });
  }

  loadMyDecks().forEach(register);

  function newDeckId() {
    // 最初からある単語帳の id（business など）とぶつからないよう、決まった頭を付ける
    return "my-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
  }

  VocabApp.registerHomeCard({
    id: FEATURE_ID,
    order: 48,
    render: function (container) {
      container.appendChild(el("button", {
        type: "button",
        class: "btn deck-create-open",
        text: "📚 新しい単語帳を作る",
        onclick: function () { VocabApp.navigate(FEATURE_ID); }
      }));
    }
  });

  VocabApp.registerFeature({
    id: FEATURE_ID,
    title: "単語帳を作る",
    icon: "📚",
    order: 44,
    nav: false,
    css: `
      .deck-create-open,
      .feature-deck-create .btn-wide {
        width: 100%;
      }
      .feature-deck-create .deck-create-message {
        min-height: 1.6em;
        margin: var(--space) 0;
        font-weight: bold;
        color: var(--color-good);
      }
      .feature-deck-create .deck-create-message.is-error {
        color: var(--color-bad);
      }
      .feature-deck-create .deck-create-next {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-bottom: var(--space);
      }
      .feature-deck-create h3 {
        margin: calc(var(--space) * 1.5) 0 8px;
      }
    `,
    render: function (container) {
      container.appendChild(el("button", {
        type: "button",
        class: "btn btn-plain",
        text: "← ホーム",
        onclick: function () { VocabApp.navigate("home"); }
      }));
      container.appendChild(el("h2", { class: "page-title", text: "新しい単語帳を作る" }));

      var name = el("input", { type: "text", name: "title", autocomplete: "off", maxlength: "40" });
      var message = el("p", { class: "deck-create-message", role: "status", "aria-live": "polite" });
      var next = el("div", { class: "deck-create-next" });

      function show(text, isError) {
        message.textContent = text;
        message.classList.toggle("is-error", !!isError);
        // 失敗したときに前に作った単語帳への案内が残っていると、どれの話かわからなくなるので消す
        if (isError) next.textContent = "";
      }

      // 作った直後は、次にやること（単語を足す・中身を見る）へすぐ行けるようにする
      function showNext(deck) {
        next.textContent = "";
        next.appendChild(el("button", {
          type: "button",
          class: "btn btn-primary btn-wide",
          text: "➕ 単語を追加する画面へ",
          onclick: function () { VocabApp.navigate("add-word"); }
        }));
        next.appendChild(el("button", {
          type: "button",
          class: "btn btn-wide",
          text: "📚 中身を見る",
          onclick: function () { VocabApp.navigate("decks", { deck: deck.id }); }
        }));
      }

      var form = el("form", {
        class: "add-form",
        novalidate: true,
        onsubmit: function (event) {
          // フォームを送るとページが読み直されてしまうので止める
          event.preventDefault();
          var title = name.value.trim();
          if (!title) {
            show("単語帳の名前を入れてください。", true);
            return;
          }
          // 同じ名前が並ぶと、追加やクイズで選ぶときにどれかわからなくなるので断る
          var taken = VocabApp.decks.list().some(function (d) { return d.title === title; });
          if (taken) {
            show("「" + title + "」という単語帳はもうあります。別の名前にしてください。", true);
            return;
          }
          var mine = loadMyDecks();
          var deck = { id: newDeckId(), title: title, createdAt: Date.now() };
          mine.push(deck);
          // 保存できなかったのに一覧に出すと、次に開いたとき消えて驚かせるので、保存できたときだけ登録する
          if (!VocabApp.storage.set(STORE_KEY, mine)) {
            show("作れませんでした。端末の空き容量を確かめてください。", true);
            return;
          }
          register(deck, mine.length - 1);
          show("単語帳「" + title + "」を作りました。単語は「追加」画面で、単語帳に「" + title + "」を選んで足せます。");
          showNext(deck);
          name.value = "";
          renderList();
        }
      }, [
        el("label", { class: "field" }, [el("span", { class: "field-label", text: "単語帳の名前" }), name]),
        el("button", { type: "submit", class: "btn btn-primary btn-wide", text: "作る" })
      ]);

      var listBox = el("div");
      function renderList() {
        listBox.textContent = "";
        var mine = loadMyDecks();
        if (!mine.length) return;
        listBox.appendChild(el("h3", { text: "作った単語帳" }));
        listBox.appendChild(el("div", { class: "list" }, mine.map(function (d) {
          var deck = VocabApp.decks.get(d.id);
          return el("button", {
            type: "button",
            class: "list-button",
            onclick: function () { VocabApp.navigate("decks", { deck: d.id }); }
          }, [
            el("span", { class: "list-button-title", text: d.title }),
            el("span", { class: "list-button-sub", text: (deck ? deck.words.length : 0) + " 語" })
          ]);
        })));
      }

      container.appendChild(form);
      container.appendChild(message);
      container.appendChild(next);
      container.appendChild(listBox);
      renderList();
    }
  });
})();
