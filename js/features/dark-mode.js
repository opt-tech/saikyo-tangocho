// ダークモード。夜や暗い部屋で画面がまぶしくないよう、色を暗い組み合わせに切り替える。
// 下のナビは数に限りがある（スマホで7個まで）ので、画面は足さず、ホームのカードで切り替える。
// css/base.css はみんなが使う共通ファイルなので書き換えず、CSS 変数を上書きして色を変える。
(function () {
  var el = VocabApp.el;
  var MODE_KEY = "dark-mode:mode"; // "light" / "dark" / "auto"。保存がない古いデータでは "light" として扱う

  // ダークのときに上書きする色。名前は css/base.css の CSS 変数と同じ。
  // 文字と背景の明るさの差を十分にとって、暗い画面でも読みやすくしている。
  var DARK_COLORS = {
    "--color-primary": "#6c9bff",      // 元の青は暗い背景だと沈んで読みにくいので、少し明るくする
    "--color-primary-text": "#0e1420", // 明るくした青の上に白文字だと読みにくいので、文字を暗くする
    "--color-bg": "#121418",
    "--color-surface": "#1e2129",
    "--color-text": "#e8eaf0",
    "--color-muted": "#a3abbd",
    "--color-border": "#3a4050",
    "--color-good": "#4cc27e",
    "--color-good-bg": "#16301f",
    "--color-bad": "#ff7a7a",
    "--color-bad-bg": "#3a1c1c"
  };
  var LIGHT_THEME_COLOR = "#2f6fed"; // index.html の theme-color と同じ値

  var MODES = [
    { id: "light", label: "☀️ ライト" },
    { id: "dark", label: "🌙 ダーク" },
    { id: "auto", label: "📱 端末に合わせる" }
  ];

  // 端末（スマホ）のダークモード設定を見る。古いブラウザで使えなくても止まらないようにする
  var systemDark = null;
  try {
    systemDark = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  } catch (err) {
    systemDark = null;
  }

  function loadMode() {
    var mode = VocabApp.storage.get(MODE_KEY, "light");
    // 壊れた値や知らない値が入っていても、ライトとして動かす
    return mode === "dark" || mode === "auto" ? mode : "light";
  }

  function isDark(mode) {
    if (mode === "dark") return true;
    if (mode === "auto") return !!(systemDark && systemDark.matches);
    return false;
  }

  function apply() {
    var root = document.documentElement;
    var dark = isDark(loadMode());
    Object.keys(DARK_COLORS).forEach(function (name) {
      // ライトに戻すときは上書きを消して、css/base.css の元の色に戻す
      if (dark) root.style.setProperty(name, DARK_COLORS[name]);
      else root.style.removeProperty(name);
    });
    // 入力欄やスクロールバーなど、ブラウザが描く部品も暗い色にしてもらう
    root.style.colorScheme = dark ? "dark" : "";
    // css/base.css で色が直接書かれている場所を直すための目印（下の css で使う）
    root.classList.toggle("dark-mode", dark);
    // スマホのブラウザ上部の色も合わせる
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? DARK_COLORS["--color-bg"] : LIGHT_THEME_COLOR);
  }

  // 読み込んだらすぐに色を当てる。ホームを開くまで待つと、ほかの画面が明るいままになるため
  apply();

  // 「端末に合わせる」のとき、使っている途中で端末の設定が変わっても追いかける
  if (systemDark) {
    var onChange = function () { if (loadMode() === "auto") apply(); };
    if (systemDark.addEventListener) systemDark.addEventListener("change", onChange);
    else if (systemDark.addListener) systemDark.addListener(onChange); // 古い Safari 向け
  }

  // ホームのカード。registerFeature は css を読み込むためだけに使い、ナビには並べない
  VocabApp.registerFeature({
    id: "dark-mode",
    title: "ダークモード",
    icon: "🌙",
    nav: false,
    order: 900,
    css: `
      .dark-mode-buttons {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 8px;
      }
      .dark-mode-buttons > .btn {
        flex: 1 1 0;
        min-width: 96px;
        padding-left: 8px;
        padding-right: 8px;
      }
      /* 保存失敗などのお知らせは、css/base.css で文字色が白に固定されている。
         ダークでは背景（--color-text）が明るくなり白文字が読めなくなるので、文字を暗くする */
      html.dark-mode .app-toast {
        color: var(--color-bg);
      }
      /* 「覚えた」「まだ」などの色付きボタンも白文字が固定。明るくした緑・赤の上では暗い文字のほうが読みやすい */
      html.dark-mode .btn-good,
      html.dark-mode .btn-bad {
        color: var(--color-bg);
      }
    `,
    render: function (container) {
      // ナビにない画面に直接来たときは、ホームに案内する
      container.appendChild(el("p", { class: "notice", text: "ダークモードはホーム画面のカードで切り替えられます。" }));
      container.appendChild(el("button", { type: "button", class: "btn btn-primary", text: "ホームへ", onclick: function () { VocabApp.navigate("home"); } }));
    }
  });

  VocabApp.registerHomeCard({
    id: "dark-mode",
    order: 90,
    render: function (container) {
      var buttons = el("div", { class: "dark-mode-buttons", role: "group", "aria-label": "画面の色" });

      function draw() {
        var current = loadMode();
        buttons.textContent = "";
        MODES.forEach(function (m) {
          var selected = m.id === current;
          buttons.appendChild(el("button", {
            type: "button",
            class: "btn" + (selected ? " btn-primary" : ""),
            "aria-pressed": selected ? "true" : "false",
            text: m.label,
            onclick: function () {
              VocabApp.storage.set(MODE_KEY, m.id);
              apply();
              draw();
            }
          }));
        });
      }

      draw();
      container.appendChild(el("div", { class: "notice" }, [
        el("div", { class: "list-button-title", text: "🌙 画面の色" }),
        buttons
      ]));
    }
  });
})();
