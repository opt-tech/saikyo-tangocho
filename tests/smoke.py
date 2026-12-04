"""単語帳の基本動作を、スマホ幅とPC幅で確かめる。

PR ごとに GitHub Actions で動く。手元でも `python3 tests/smoke.py` で動かせる（Playwright が入っている場合）。
どの機能を足しても、ホーム・カード・クイズ・単語の追加が今までどおり動くことを見る。
"""
import sys, json, subprocess, time, pathlib
from playwright.sync_api import sync_playwright

repo = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).parent.parent).resolve()
tag = "smoke"
shots = repo / "test-results"
shots.mkdir(exist_ok=True)
results = []

def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))

def run(page, label, url, shot):
    errors = []
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_selector("#app-nav button")
    page.evaluate("localStorage.clear()")
    page.reload()
    page.wait_for_selector("#app-nav button")
    nav = page.locator("#app-nav button").count()
    check(f"{label}: ナビが出る（{nav}個）", nav >= 5)
    check(f"{label}: ホームに今日の学習と正答率", "今日の学習" in page.inner_text("#app-main") and "正答率" in page.inner_text("#app-main"))
    if shot: page.screenshot(path=str(shots / f"{tag}-{label}-home.png"))

    # カード
    page.click("#app-nav button:has-text('カード')")
    page.click("button.list-button:has-text('就活')")
    for i in range(4):
        page.click(".flash-card")
        if shot and i == 0: page.screenshot(path=str(shots / f"{tag}-{label}-card.png"))
        page.click("button:has-text('覚えた')" if i < 3 else "button.btn-bad:has-text('難しい')")
    recs = page.evaluate("JSON.parse(localStorage.getItem('vocab:records')||'[]').length")
    check(f"{label}: カードで覚えた／まだが記録される", recs == 4, f"{recs}件")

    # クイズ 10問
    page.click("#app-nav button:has-text('クイズ')")
    page.click("button.list-button:has-text('IT')")
    for i in range(10):
        page.locator(".quiz-choice").first.click()
        if shot and i == 0: page.screenshot(path=str(shots / f"{tag}-{label}-quiz.png"))
        page.locator("button:has-text('次の問題へ'), button:has-text('結果を見る')").first.click()
    check(f"{label}: クイズ10問でスコアが出る", page.locator(".quiz-score").count() == 1, page.inner_text(".quiz-score") if page.locator(".quiz-score").count() else "")

    # 単語の追加
    page.click("#app-nav button:has-text('追加')")
    page.fill("input[name=term]", "curious")
    page.fill("input[name=meaning]", "好奇心が強い")
    page.click("button[type=submit]")
    check(f"{label}: 単語を追加できる", "追加しました" in page.inner_text(".add-message"))
    page.click("#app-nav button:has-text('単語帳')")
    page.click("button.list-button:has-text('じぶん')")
    page.wait_for_selector(".deck-word, .notice")
    check(f"{label}: 追加した単語が単語帳に出る", "curious" in page.inner_text("#app-main"))

    # 再読み込みしても残る
    page.reload()
    page.wait_for_selector("#app-nav button")
    page.click("#app-nav button:has-text('ホーム')")
    page.wait_for_selector(".home-stats")
    recs = page.evaluate("JSON.parse(localStorage.getItem('vocab:records')||'[]').length")
    check(f"{label}: 再読み込み後も記録が残る", recs == 14 and "14 問" in page.inner_text("#app-main"), f"{recs}件")

    # はみ出しと押しやすさ
    over = page.evaluate("document.documentElement.scrollWidth - window.innerWidth")
    check(f"{label}: 横にはみ出さない", over <= 0, f"{over}px")
    small = []
    for fid in ["home", "decks", "flashcards", "quiz", "add-word"]:
        page.evaluate(f"VocabApp.navigate('{fid}')")
        small += page.evaluate("""() => [...document.querySelectorAll('button, input, select')]
          .filter(e => e.offsetParent !== null && e.getBoundingClientRect().height < 44)
          .map(e => (e.textContent || e.name).trim().slice(0, 12) + ':' + Math.round(e.getBoundingClientRect().height))""")
    check(f"{label}: 押せるものが44px以上", not small, ", ".join(small))
    check(f"{label}: コンソールにエラーなし", not errors, " | ".join(errors)[:300])

server = subprocess.Popen([sys.executable, "-I", "-m", "http.server", "8765", "--directory", str(repo)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for label, url, ctxargs, shot in [
            ("スマホ幅・file", f"file://{repo}/index.html", dict(viewport={"width": 375, "height": 740}, device_scale_factor=2, has_touch=True, is_mobile=True), True),
            ("PC幅・file", f"file://{repo}/index.html", dict(viewport={"width": 1280, "height": 800}), True),
            ("スマホ幅・http", "http://localhost:8765/index.html", dict(viewport={"width": 375, "height": 740}, device_scale_factor=2, has_touch=True, is_mobile=True), False),
        ]:
            ctx = browser.new_context(locale="ja-JP", **ctxargs)
            page = ctx.new_page()
            try:
                run(page, label, url, shot)
            except Exception as e:
                check(f"{label}: 途中で止まった", False, str(e).splitlines()[0][:200])
                page.screenshot(path=str(shots / f"{tag}-{label}-FAIL.png"))
            ctx.close()
        browser.close()
finally:
    server.terminate()

bad = [r for r in results if not r[1]]
for name, ok, detail in results:
    print(("OK  " if ok else "NG  ") + name + (f"  [{detail}]" if detail else ""))
print(f"\n{len(results) - len(bad)}/{len(results)} 通過")
sys.exit(1 if bad else 0)
