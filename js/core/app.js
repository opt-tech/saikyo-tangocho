// 最強の単語帳の土台。
// 機能（js/features/）や単語帳（js/data/）は、ここで作る VocabApp を通してだけ土台とやり取りする。
// そうしておくと、何人もが同時に別々の機能を足しても、お互いのファイルを触らずに済む。
(function () {
  "use strict";

  // localStorage のキーは必ずこれで始める。同じ端末のほかのアプリのデータと混ざらないようにするため。
  var PREFIX = "vocab:";

  // 公開サイト（http / https）では、毎回ちがう ?v= を付けてファイルを読み直す。
  // スマホに古いファイルが残って「直したのに変わらない」となるのを防ぐため。index.html と同じやり方。
  var VERSION_QUERY = /^https?:$/.test(location.protocol) ? "?v=" + Date.now() : "";

  var features = {};     // 機能の id → registerFeature で渡された設定
  var homeCards = {};    // カードの id → registerHomeCard で渡された設定
  var builtinDecks = {}; // 単語帳の id → { id, title, order, words }
  var queue = [];        // js/manifest.js に書かれたファイル（"features/quiz" など）
  var started = false;
  var pendingNav = null; // 起動前に navigate が呼ばれたときの行き先
  var currentId = null;  // いま表示している機能の id
  var mainEl = null;
  var navEl = null;
  var toastTimer = null;

  // ---------- 保存 ----------

  // 保存データが壊れていても、容量がいっぱいでも、画面を真っ白にしないことを優先する。
  // だから読み書きはすべて try / catch で包み、失敗したら初期値で続ける。
  function readJSON(fullKey, fallback) {
    try {
      var raw = localStorage.getItem(fullKey);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      console.warn("保存データを読めなかったので、初期値で続けます: " + fullKey, err);
      return fallback;
    }
  }

  function writeJSON(fullKey, value) {
    try {
      localStorage.setItem(fullKey, JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn("保存できませんでした: " + fullKey, err);
      notify("保存できませんでした。端末の空き容量を確かめてください。");
      return false;
    }
  }

  var storage = {
    // キーは「自分の機能 id:名前」の形にする（例: "quiz:best"）。土台は "records" と "decks" を使う。
    get: function (key, fallback) {
      return readJSON(PREFIX + key, fallback === undefined ? null : fallback);
    },
    set: function (key, value) {
      return writeJSON(PREFIX + key, value);
    }
  };

  function isObject(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  // ---------- 単語帳 ----------

  function isWord(w) {
    return isObject(w) && w.id !== undefined && w.id !== null && typeof w.term === "string" && typeof w.meaning === "string";
  }

  // 足りない項目を空文字で埋める。知らない項目（あとで誰かが足した項目）は消さずに残す。
  function normalizeWord(w) {
    return Object.assign({}, w, {
      id: String(w.id),
      term: String(w.term || "").trim(),
      meaning: String(w.meaning || "").trim(),
      example: w.example ? String(w.example) : "",
      exampleJa: w.exampleJa ? String(w.exampleJa) : ""
    });
  }

  function newWordId() {
    return "u-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  }

  // 利用者が足した・直した・消した単語は、js/data/ の単語帳とは分けて保存する。
  // こうしておくと、あとで js/data/ の単語を直したときも、利用者の変更と両方が生きる。
  // 形: vocab:decks = { 単語帳id: { added: [単語], changed: { 単語id: 単語 }, removed: [単語id] } }
  var DECK_KEY = "decks";

  function loadEdits() {
    var all = storage.get(DECK_KEY, {});
    return isObject(all) ? all : {};
  }

  function editsFor(all, deckId) {
    var e = isObject(all[deckId]) ? all[deckId] : {};
    return Object.assign({}, e, {
      added: Array.isArray(e.added) ? e.added.filter(isWord) : [],
      changed: isObject(e.changed) ? e.changed : {},
      removed: Array.isArray(e.removed) ? e.removed.map(String) : []
    });
  }

  function buildDeck(deckId) {
    var base = builtinDecks[deckId];
    if (!base) return null;
    var e = editsFor(loadEdits(), deckId);
    var words = [];
    base.words.forEach(function (w) {
      if (e.removed.indexOf(w.id) !== -1) return;
      var changed = e.changed[w.id];
      words.push(isWord(changed) ? normalizeWord(Object.assign({}, w, changed, { id: w.id })) : normalizeWord(w));
    });
    e.added.forEach(function (w) {
      words.push(normalizeWord(w));
    });
    return { id: base.id, title: base.title, words: words };
  }

  // 読み込みは並行して進むので、登録された順番は毎回変わりうる。order と id で並べて順番を固定する。
  function byOrder(a, b) {
    var oa = typeof a.order === "number" ? a.order : 100;
    var ob = typeof b.order === "number" ? b.order : 100;
    if (oa !== ob) return oa - ob;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  }

  function sortedValues(map) {
    return Object.keys(map).map(function (k) { return map[k]; }).sort(byOrder);
  }

  var decks = {
    list: function () {
      return sortedValues(builtinDecks).map(function (d) { return buildDeck(d.id); });
    },
    get: function (deckId) {
      return buildDeck(deckId);
    },
    // 保存できたら保存した単語（id 付き）を、できなければ null を返す
    addWord: function (deckId, word) {
      if (!builtinDecks[deckId] || !isObject(word)) return null;
      var w = normalizeWord(Object.assign({}, word, { id: word.id ? word.id : newWordId() }));
      if (!w.term || !w.meaning) return null;
      var all = loadEdits();
      var e = editsFor(all, deckId);
      e.added.push(w);
      all[deckId] = e;
      return storage.set(DECK_KEY, all) ? Object.assign({}, w) : null;
    },
    updateWord: function (deckId, word) {
      if (!builtinDecks[deckId] || !isObject(word) || word.id === undefined) return null;
      var id = String(word.id);
      var all = loadEdits();
      var e = editsFor(all, deckId);
      var saved = null;
      e.added = e.added.map(function (w) {
        if (String(w.id) !== id) return w;
        saved = normalizeWord(Object.assign({}, w, word, { id: id }));
        return saved;
      });
      if (!saved) {
        var original = builtinDecks[deckId].words.filter(function (w) { return w.id === id; })[0];
        if (!original) return null;
        saved = normalizeWord(Object.assign({}, original, e.changed[id], word, { id: id }));
        e.changed[id] = saved;
      }
      all[deckId] = e;
      return storage.set(DECK_KEY, all) ? Object.assign({}, saved) : null;
    },
    removeWord: function (deckId, wordId) {
      if (!builtinDecks[deckId]) return false;
      var id = String(wordId);
      var all = loadEdits();
      var e = editsFor(all, deckId);
      var before = e.added.length;
      e.added = e.added.filter(function (w) { return String(w.id) !== id; });
      if (e.added.length === before) {
        var exists = builtinDecks[deckId].words.some(function (w) { return w.id === id; });
        if (!exists) return false;
        if (e.removed.indexOf(id) === -1) e.removed.push(id);
        delete e.changed[id];
      }
      all[deckId] = e;
      return storage.set(DECK_KEY, all);
    }
  };

  function registerDeck(deck) {
    if (!isObject(deck) || !deck.id || !Array.isArray(deck.words)) {
      console.error("registerDeck には { id, title, words } を渡してください", deck);
      return;
    }
    if (builtinDecks[deck.id]) {
      console.warn("同じ id の単語帳がすでにあるので、あとから来たほうは使いません: " + deck.id);
      return;
    }
    builtinDecks[deck.id] = {
      id: String(deck.id),
      title: String(deck.title || deck.id),
      order: deck.order,
      // id を書き忘れた単語があっても動くよう、並び順から id を作っておく
      words: deck.words.filter(isObject).map(function (w, i) {
        return normalizeWord(Object.assign({}, w, { id: w.id ? w.id : deck.id + "-" + (i + 1) }));
      })
    };
  }

  // ---------- 学習記録 ----------

  // 形: vocab:records = [{ wordId, deckId, correct, at }]。at は記録した時刻（ミリ秒）。
  var RECORD_KEY = "records";

  var records = {
    all: function () {
      var list = storage.get(RECORD_KEY, []);
      if (!Array.isArray(list)) return [];
      return list.filter(isObject).map(function (r) { return Object.assign({}, r); });
    },
    add: function (record) {
      if (!isObject(record) || record.wordId === undefined) return null;
      var r = Object.assign({}, record, {
        wordId: String(record.wordId),
        deckId: String(record.deckId || ""),
        correct: !!record.correct,
        at: Date.now()
      });
      var list = storage.get(RECORD_KEY, []);
      if (!Array.isArray(list)) list = [];
      list.push(r);
      return storage.set(RECORD_KEY, list) ? r : null;
    }
  };

  // ---------- 画面の部品 ----------

  // innerHTML を使わずに部品を作るための関数。
  // 利用者が入力した文字を innerHTML に入れると、その文字がプログラムとして動いてしまうことがあるため。
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (name) {
      var value = attrs[name];
      if (value === null || value === undefined || value === false || name === "value") return;
      if (name === "text") {
        node.textContent = value;
      } else if (name === "class" || name === "className") {
        node.className = value;
      } else if (name.slice(0, 2) === "on" && typeof value === "function") {
        node.addEventListener(name.slice(2).toLowerCase(), value);
      } else if (name === "style" && isObject(value)) {
        Object.assign(node.style, value);
      } else {
        node.setAttribute(name, value === true ? "" : String(value));
      }
    });
    appendChildren(node, children);
    // select の value は、選択肢（子要素）を入れたあとでないと効かないので最後に入れる
    if (attrs.value !== undefined && attrs.value !== null) node.value = attrs.value;
    return node;
  }

  function appendChildren(node, children) {
    if (children === null || children === undefined || children === false) return;
    if (Array.isArray(children)) {
      children.forEach(function (c) { appendChildren(node, c); });
    } else if (children instanceof Node) {
      node.appendChild(children);
    } else {
      node.appendChild(document.createTextNode(String(children)));
    }
  }

  function notify(message) {
    if (!document.body) return;
    var box = document.querySelector(".app-toast");
    if (!box) {
      box = el("div", { class: "app-toast", role: "status" });
      document.body.appendChild(box);
    }
    box.textContent = message;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.hidden = true; }, 4000);
  }

  // 「どの単語帳で始める？」の一覧。カードやクイズなど、単語帳を選んで始める機能で共通に使う。
  // options.title で見出しを変えられる。
  function deckPicker(container, featureId, options) {
    var title = options && options.title ? options.title : "どの単語帳で始める？";
    container.appendChild(el("h2", { class: "page-title", text: title }));
    var list = decks.list();
    if (!list.length) {
      container.appendChild(el("p", { class: "notice", text: "単語帳がまだありません。" }));
      return;
    }
    container.appendChild(el("div", { class: "list" }, list.map(function (deck) {
      return el("button", {
        type: "button",
        class: "list-button",
        onclick: function () { navigate(featureId, { deck: deck.id }); }
      }, [
        el("span", { class: "list-button-title", text: deck.title }),
        el("span", { class: "list-button-sub", text: deck.words.length + " 語" })
      ]);
    })));
  }

  // ---------- 機能と画面の切り替え ----------

  function registerFeature(feature) {
    if (!isObject(feature) || !feature.id || typeof feature.render !== "function") {
      console.error("registerFeature には { id, title, render } を渡してください", feature);
      return;
    }
    if (features[feature.id]) {
      console.warn("同じ id の機能がすでにあるので、あとから来たほうは使いません: " + feature.id);
      return;
    }
    features[feature.id] = feature;
    // 機能の見た目はその機能のファイルに書く。ここで <style> にして読み込む。
    if (feature.css) {
      var style = document.createElement("style");
      style.setAttribute("data-feature", feature.id);
      style.textContent = feature.css;
      document.head.appendChild(style);
    }
    if (started) renderNav();
  }

  function registerHomeCard(card) {
    if (!isObject(card) || !card.id || typeof card.render !== "function") {
      console.error("registerHomeCard には { id, order, render } を渡してください", card);
      return;
    }
    if (homeCards[card.id]) {
      console.warn("同じ id のホームカードがすでにあるので、あとから来たほうは使いません: " + card.id);
      return;
    }
    homeCards[card.id] = card;
  }

  function renderHomeCards(container) {
    sortedValues(homeCards).forEach(function (card) {
      var box = el("div", { class: "home-card home-card-" + card.id });
      container.appendChild(box);
      // 1枚のカードが壊れても、ほかのカードとホーム画面は出し続ける
      try {
        card.render(box);
      } catch (err) {
        console.error("ホームカード「" + card.id + "」の表示でエラーが出ました", err);
        box.textContent = "";
        box.appendChild(el("p", { class: "notice notice-error", text: "このカードは表示できませんでした" }));
      }
    });
  }

  function navFeatures() {
    return sortedValues(features).filter(function (f) { return f.nav !== false; });
  }

  function renderNav() {
    if (!navEl) return;
    navEl.textContent = "";
    navFeatures().forEach(function (f) {
      navEl.appendChild(el("button", {
        type: "button",
        class: "nav-button",
        "data-feature": f.id,
        onclick: function () { navigate(f.id); }
      }, [
        el("span", { class: "nav-icon", "aria-hidden": "true", text: f.icon || "・" }),
        el("span", { class: "nav-label", text: f.title || f.id })
      ]));
    });
    markActiveNav();
  }

  function markActiveNav() {
    if (!navEl) return;
    Array.prototype.forEach.call(navEl.querySelectorAll(".nav-button"), function (b) {
      var active = b.getAttribute("data-feature") === currentId;
      b.classList.toggle("is-active", active);
      if (active) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
  }

  function navigate(featureId, params) {
    if (!started) {
      pendingNav = { id: featureId, params: params };
      return;
    }
    var feature = features[featureId];
    if (!feature) {
      console.warn("その機能は見つかりません: " + featureId);
      return;
    }
    currentId = featureId;
    markActiveNav();
    mainEl.textContent = "";
    var container = el("section", { class: "feature feature-" + featureId });
    mainEl.appendChild(container);
    // ある機能が表示中にエラーを出しても、ナビやほかの機能は使えるようにする
    try {
      feature.render(container, params || {});
    } catch (err) {
      console.error("機能「" + featureId + "」の表示でエラーが出ました", err);
      container.textContent = "";
      container.appendChild(el("p", { class: "notice notice-error", text: "この機能は表示できませんでした" }));
    }
    window.scrollTo(0, 0);
  }

  // ---------- 起動 ----------

  function use(path) {
    if (started) {
      console.warn("VocabApp.use は js/manifest.js の中だけで使ってください: " + path);
      return;
    }
    // ほかのフォルダや外部のファイルを読み込めないよう、決まった形の名前だけ受け付ける
    if (typeof path !== "string" || !/^(features|data)\/[a-z0-9_-]+$/i.test(path)) {
      console.error("VocabApp.use には \"features/名前\" か \"data/名前\" を渡してください: " + path);
      return;
    }
    if (queue.indexOf(path) === -1) queue.push(path);
  }

  // 読み込みに失敗しても止まらないよう、成功でも失敗でも次に進む
  function loadScript(src) {
    return new Promise(function (resolve) {
      var s = document.createElement("script");
      s.src = src + VERSION_QUERY;
      s.onload = function () { resolve(true); };
      s.onerror = function () {
        console.error("読み込めませんでした: " + src);
        resolve(false);
      };
      document.head.appendChild(s);
    });
  }

  function whenDomReady() {
    return new Promise(function (resolve) {
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", resolve);
      else resolve();
    });
  }

  function start() {
    mainEl = document.getElementById("app-main");
    navEl = document.getElementById("app-nav");
    started = true;
    renderNav();
    var first = pendingNav || (features.home ? { id: "home" } : navFeatures()[0]);
    pendingNav = null;
    if (first) {
      navigate(first.id, first.params);
    } else {
      mainEl.textContent = "";
      mainEl.appendChild(el("p", { class: "notice", text: "機能がまだありません。" }));
    }
  }

  window.VocabApp = {
    use: use,
    registerFeature: registerFeature,
    registerHomeCard: registerHomeCard,
    renderHomeCards: renderHomeCards,
    registerDeck: registerDeck,
    decks: decks,
    records: records,
    storage: storage,
    navigate: navigate,
    el: el,
    deckPicker: deckPicker
  };

  // 一覧（js/manifest.js）→ そこに書かれたファイルすべて、の順に読み込んでから起動する。
  // 全部そろってから起動するので、manifest.js の行の順番に依存しない。
  loadScript("js/manifest.js")
    .then(function () {
      return Promise.all(queue.map(function (path) { return loadScript("js/" + path + ".js"); }));
    })
    .then(whenDomReady)
    .then(start)
    .catch(function (err) {
      console.error("起動できませんでした", err);
      var main = document.getElementById("app-main");
      if (main) main.textContent = "起動できませんでした。再読み込みしてみてください。";
    });
})();
