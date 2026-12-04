// ホーム画面。今日どれだけ学習したかと、これまでの正答率を出す。
// ほかの機能がホームに何か出したいときは、このファイルを編集せずに registerHomeCard を使う。
// そのために、画面のいちばん下で renderHomeCards を呼んでいる。
(function () {
  var el = VocabApp.el;

  // 「今日」はその端末の時計の日付で数える。夜中の0時で切り替わる。
  function isToday(time) {
    var d = new Date(time);
    var now = new Date();
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  }

  function stat(label, value, sub) {
    return el("div", { class: "home-stat" }, [
      el("div", { class: "home-stat-label", text: label }),
      el("div", { class: "home-stat-value", text: value }),
      sub ? el("div", { class: "home-stat-sub", text: sub }) : null
    ]);
  }

  VocabApp.registerFeature({
    id: "home",
    title: "ホーム",
    icon: "🏠",
    order: 0,
    css: `
      .home-stats {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 12px;
        margin-bottom: var(--space);
      }
      .home-stat {
        background: var(--color-surface);
        border: 1px solid var(--color-border);
        border-radius: var(--radius);
        padding: var(--space);
        text-align: center;
      }
      .home-stat-label {
        color: var(--color-muted);
        font-weight: bold;
      }
      .home-stat-value {
        font-size: var(--font-size-huge);
        font-weight: bold;
        color: var(--color-primary);
        line-height: 1.3;
      }
      .home-stat-sub {
        color: var(--color-muted);
      }
      .home-card {
        margin-bottom: var(--space);
      }
    `,
    render: function (container) {
      var records = VocabApp.records.all();
      var today = records.filter(function (r) { return isToday(r.at); }).length;
      var correct = records.filter(function (r) { return r.correct; }).length;
      // まだ1問も解いていないときは 0% ではなく「—」にする（0% だと全部まちがえたように見えるため）
      var rate = records.length ? Math.round((correct / records.length) * 100) + "%" : "—";

      container.appendChild(el("div", { class: "home-stats" }, [
        stat("今日の学習", today + " 問"),
        stat("正答率", rate, "これまで " + records.length + " 問")
      ]));
      if (!records.length) {
        container.appendChild(el("p", { class: "notice", text: "下の「カード」か「クイズ」から始めてみよう。" }));
      }
      VocabApp.renderHomeCards(container);
    }
  });
})();
