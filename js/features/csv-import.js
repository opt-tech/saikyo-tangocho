// CSV で単語をまとめて登録する画面。
// 下のナビは7個までしか並べられないので画面はナビに出さず（nav: false）、ホームのカードから入る。
// 1語ずつは「追加」の画面、何十語もまとめて入れたいときはこの画面、という分け方にした。
(function () {
  var el = VocabApp.el;
  var FEATURE_ID = "csv-import";
  // 最初は「じぶんの単語帳」を選んでおく。「追加」の画面と同じにして迷わないようにする。
  var DEFAULT_DECK = "mine";
  var COLUMNS = ["term", "meaning", "example", "exampleJa"];

  // CSV を行と列に分ける。
  // 単純に「,」で区切ると、例文の中のカンマや改行（"..." で囲まれた部分）で列がずれるので、
  // 1文字ずつ見て、" の中にいるかどうかを覚えながら区切る。
  function parseCsv(text) {
    var rows = [];
    var row = [];
    var cell = "";
    var inQuotes = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (inQuotes) {
        if (c === '"') {
          // "" は「" という文字そのもの」を表す決まり
          if (text[i + 1] === '"') {
            cell += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          cell += c;
        }
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(cell);
        cell = "";
      } else if (c === "\n" || c === "\r") {
        // Windows の改行（\r\n）を1回の改行として数える
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      } else {
        cell += c;
      }
    }
    if (cell !== "" || row.length) {
      row.push(cell);
      rows.push(row);
    }
    // 中身が空の行（ファイル末尾の空行など）は数えない
    return rows.filter(function (r) {
      return r.some(function (v) { return v.trim() !== ""; });
    });
  }

  // 1行目が見出しかどうか。Excel で作ると見出しの大文字小文字や前後の空白がゆれるので、ゆるく比べる。
  function isHeader(row) {
    return row.length > 0 && row[0].trim().toLowerCase() === "term";
  }

  // CSV の行を単語の形にする。見出しがあればその並びに従い、なければ term,meaning,example,exampleJa の順とみなす。
  function rowsToWords(rows) {
    var order = COLUMNS;
    if (rows.length && isHeader(rows[0])) {
      var header = rows[0].map(function (h) { return h.trim().toLowerCase(); });
      order = header.map(function (h) {
        var found = COLUMNS.filter(function (name) { return name.toLowerCase() === h; })[0];
        return found || null;
      });
      rows = rows.slice(1);
    }
    return rows.map(function (r, i) {
      var w = { term: "", meaning: "", example: "", exampleJa: "" };
      order.forEach(function (name, col) {
        if (name && r[col] !== undefined) w[name] = r[col].trim();
      });
      // 何行目かを覚えておき、入れられなかった行を利用者に伝えるのに使う
      w.line = i + 1;
      return w;
    });
  }

  // ファイルを文字にする。CSV は BOM 付き UTF-8 を基本にするが、
  // 日本語版 Excel で保存した CSV は Shift_JIS のことが多いので、UTF-8 で読めなければ読み直す。
  function decode(buffer) {
    var text;
    try {
      text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
    } catch (err) {
      text = new TextDecoder("shift_jis").decode(buffer);
    }
    // BOM（ファイル先頭の目印の1文字）が見出しにくっつくと "term" と一致しなくなるので外す
    return text.replace(/^﻿/, "");
  }

  // ひな形を渡す。どの形で作ればいいか迷わないように、見出しと1語の例を入れておく。
  function downloadTemplate() {
    var csv = "﻿" + COLUMNS.join(",") + "\r\n" +
      'curious,好奇心が強い,"She is curious about everything.",彼女は何にでも興味がある。\r\n';
    var url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    // ファイル名を日本語にすると、ブラウザによっては名前が「download」になり拡張子も消えたので英字にした
    var a = el("a", { href: url, download: "vocab-template.csv" });
    document.body.appendChild(a);
    a.click();
    a.remove();
    // すぐに消すとダウンロードが始まる前に消えることがあるので、少し待ってから片付ける
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  VocabApp.registerHomeCard({
    id: FEATURE_ID,
    order: 50,
    render: function (container) {
      container.appendChild(el("button", {
        type: "button",
        class: "btn csv-import-open",
        text: "📄 CSVで単語をまとめて登録",
        onclick: function () { VocabApp.navigate(FEATURE_ID); }
      }));
    }
  });

  VocabApp.registerFeature({
    id: FEATURE_ID,
    title: "CSV登録",
    icon: "📄",
    order: 45,
    nav: false,
    css: `
      .csv-import-open,
      .feature-csv-import .btn-wide {
        width: 100%;
      }
      .feature-csv-import .csv-help {
        color: var(--color-muted);
        margin: 0 0 var(--space);
      }
      .feature-csv-import .csv-help code {
        word-break: break-all;
      }
      .feature-csv-import textarea {
        width: 100%;
        min-height: 8em;
        padding: 8px;
        border: 1px solid var(--color-border);
        border-radius: var(--radius);
        box-sizing: border-box;
      }
      .feature-csv-import input[type=file] {
        width: 100%;
        box-sizing: border-box;
      }
      .feature-csv-import .csv-or {
        text-align: center;
        color: var(--color-muted);
        margin: 8px 0;
      }
      .feature-csv-import .csv-actions {
        display: flex;
        flex-direction: column;
        gap: 10px;
        margin-top: var(--space);
      }
      .feature-csv-import .csv-message {
        min-height: 1.6em;
        margin: var(--space) 0 0;
        font-weight: bold;
        color: var(--color-good);
        white-space: pre-line;
      }
      .feature-csv-import .csv-message.is-error {
        color: var(--color-bad);
      }
    `,
    render: function (container) {
      container.appendChild(el("button", {
        type: "button",
        class: "btn btn-plain",
        text: "← ホーム",
        onclick: function () { VocabApp.navigate("home"); }
      }));
      container.appendChild(el("h2", { class: "page-title", text: "CSVでまとめて登録" }));

      var decks = VocabApp.decks.list();
      if (!decks.length) {
        container.appendChild(el("p", { class: "notice", text: "単語帳がまだありません。" }));
        return;
      }
      var selected = decks.some(function (d) { return d.id === DEFAULT_DECK; }) ? DEFAULT_DECK : decks[0].id;

      container.appendChild(el("p", { class: "csv-help" }, [
        "1行に1語。列は「英単語,意味,例文,例文の訳」の順です（例文はなくてもOK）。1行目を見出し ",
        el("code", { text: "term,meaning,example,exampleJa" }),
        " にしても、しなくても読めます。"
      ]));

      var deckSelect = el("select", { name: "deck", value: selected }, decks.map(function (d) {
        return el("option", { value: d.id, text: d.title });
      }));
      var fileInput = el("input", { type: "file", name: "csv-file", accept: ".csv,text/csv" });
      var textArea = el("textarea", {
        name: "csv-text",
        rows: "6",
        autocomplete: "off",
        autocapitalize: "none",
        spellcheck: "false",
        placeholder: "apple,りんご\nbook,本"
      });
      var message = el("p", { class: "csv-message", role: "status", "aria-live": "polite" });

      function show(text, isError) {
        message.textContent = text;
        message.classList.toggle("is-error", !!isError);
      }

      // ファイルを選んだら中身を下の欄に出す。登録前に目で確かめたり、直したりできるようにするため。
      fileInput.addEventListener("change", function () {
        var file = fileInput.files && fileInput.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          textArea.value = decode(reader.result);
          var count = rowsToWords(parseCsv(textArea.value)).length;
          show("「" + file.name + "」を読み込みました（" + count + " 行）。よければ「登録する」を押してください。");
        };
        reader.onerror = function () {
          show("ファイルを読めませんでした。", true);
        };
        reader.readAsArrayBuffer(file);
      });

      function importWords() {
        var deckId = deckSelect.value;
        var words = rowsToWords(parseCsv(textArea.value));
        if (!words.length) {
          show("登録する単語がありません。CSVファイルを選ぶか、下の欄に入れてください。", true);
          return;
        }
        // 同じ CSV を2回読み込んでも単語が2つずつにならないよう、単語帳にすでにある英単語は飛ばす
        var deck = VocabApp.decks.get(deckId);
        var known = {};
        (deck ? deck.words : []).forEach(function (w) { known[w.term.toLowerCase()] = true; });

        var added = 0;
        var duplicates = 0;
        var missing = [];
        var failed = false;
        for (var i = 0; i < words.length; i++) {
          var w = words[i];
          if (!w.term || !w.meaning) {
            missing.push(w.line);
            continue;
          }
          var key = w.term.toLowerCase();
          if (known[key]) {
            duplicates++;
            continue;
          }
          var saved = VocabApp.decks.addWord(deckId, {
            term: w.term,
            meaning: w.meaning,
            example: w.example,
            exampleJa: w.exampleJa
          });
          if (!saved) {
            // 容量がいっぱいなどで保存できなかったら、残りも入らないのでそこで止める
            failed = true;
            break;
          }
          known[key] = true;
          added++;
        }

        var lines = ["「" + (deck ? deck.title : "") + "」に " + added + " 語を登録しました。"];
        if (duplicates) lines.push("すでにある " + duplicates + " 語は飛ばしました。");
        if (missing.length) lines.push("英単語か意味が空の行は飛ばしました（" + missing.slice(0, 10).join("、") + (missing.length > 10 ? " ほか" : "") + " 行目）。");
        if (failed) lines.push("途中で保存できなくなったので止めました。");
        show(lines.join("\n"), failed || added === 0);
        if (added && !failed) {
          textArea.value = "";
          fileInput.value = "";
        }
      }

      container.appendChild(el("label", { class: "field" }, [el("span", { class: "field-label", text: "入れる単語帳" }), deckSelect]));
      container.appendChild(el("label", { class: "field" }, [el("span", { class: "field-label", text: "CSVファイル" }), fileInput]));
      container.appendChild(el("p", { class: "csv-or", text: "または、ここに貼り付け" }));
      container.appendChild(textArea);
      container.appendChild(el("div", { class: "csv-actions" }, [
        el("button", { type: "button", class: "btn btn-primary btn-wide csv-import-submit", text: "登録する", onclick: importWords }),
        el("button", { type: "button", class: "btn btn-wide", text: "ひな形のCSVをダウンロード", onclick: downloadTemplate })
      ]));
      container.appendChild(message);
      container.appendChild(el("button", {
        type: "button",
        class: "btn btn-wide",
        text: "単語帳を見る",
        onclick: function () { VocabApp.navigate("decks", { deck: deckSelect.value }); }
      }));
    }
  });
})();
