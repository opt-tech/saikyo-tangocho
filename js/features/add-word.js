// 単語の追加。英単語と意味（例文はなくてもよい）を入れて、選んだ単語帳に足す。
// 足した単語はその端末の localStorage に保存され、カードやクイズにもそのまま出てくる。
(function () {
  var el = VocabApp.el;
  // 最初は「じぶんの単語帳」を選んでおく。なければ一覧の先頭。
  var DEFAULT_DECK = "mine";

  function field(label, input) {
    return el("label", { class: "field" }, [el("span", { class: "field-label", text: label }), input]);
  }

  function textInput(name) {
    // 英単語を入れる欄で、スマホが勝手に大文字にしたり直したりしないようにする
    return el("input", { type: "text", name: name, autocomplete: "off", autocapitalize: "none", spellcheck: "false" });
  }

  VocabApp.registerFeature({
    id: "add-word",
    title: "追加",
    icon: "➕",
    order: 40,
    css: `
      .add-form .btn {
        width: 100%;
      }
      .add-message {
        min-height: 1.6em;
        margin: var(--space) 0 0;
        font-weight: bold;
        color: var(--color-good);
      }
      .add-message.is-error {
        color: var(--color-bad);
      }
    `,
    render: function (container) {
      container.appendChild(el("h2", { class: "page-title", text: "単語を追加" }));
      var decks = VocabApp.decks.list();
      if (!decks.length) {
        container.appendChild(el("p", { class: "notice", text: "単語帳がまだありません。" }));
        return;
      }
      var selected = decks.some(function (d) { return d.id === DEFAULT_DECK; }) ? DEFAULT_DECK : decks[0].id;

      var deckSelect = el("select", { name: "deck", value: selected }, decks.map(function (d) {
        return el("option", { value: d.id, text: d.title });
      }));
      var term = textInput("term");
      var meaning = textInput("meaning");
      var example = textInput("example");
      var exampleJa = textInput("exampleJa");
      var message = el("p", { class: "add-message", role: "status", "aria-live": "polite" });

      function show(text, isError) {
        message.textContent = text;
        message.classList.toggle("is-error", !!isError);
      }

      var form = el("form", {
        class: "add-form",
        novalidate: true,
        onsubmit: function (event) {
          // フォームを送るとページが読み直されてしまうので止める
          event.preventDefault();
          var word = {
            term: term.value.trim(),
            meaning: meaning.value.trim(),
            example: example.value.trim(),
            exampleJa: exampleJa.value.trim()
          };
          if (!word.term || !word.meaning) {
            show("英単語と意味は必ず入れてください。", true);
            return;
          }
          var saved = VocabApp.decks.addWord(deckSelect.value, word);
          if (!saved) {
            show("追加できませんでした。もう一度ためしてください。", true);
            return;
          }
          var deck = VocabApp.decks.get(deckSelect.value);
          show("「" + saved.term + "」を「" + (deck ? deck.title : "") + "」に追加しました。");
          // 続けて何語も足せるよう、単語帳の選択は残して入力欄だけ空にする
          term.value = "";
          meaning.value = "";
          example.value = "";
          exampleJa.value = "";
          term.focus();
        }
      }, [
        field("単語帳", deckSelect),
        field("英単語", term),
        field("意味", meaning),
        field("例文（なくてもOK）", example),
        field("例文の訳（なくてもOK）", exampleJa),
        el("button", { type: "submit", class: "btn btn-primary", text: "追加する" })
      ]);

      container.appendChild(form);
      container.appendChild(message);
    }
  });
})();
