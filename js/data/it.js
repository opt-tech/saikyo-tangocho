// ITエンジニアがよく使う英単語。開発の現場の会話やドキュメントに出てくるものを選んだ。
// kana（カタカナ）と ipa（発音記号）は読み方。アメリカ英語の発音にそろえた。カタカナはあくまで目安。
// id は学習記録とつながっているので、一度決めたら変えない（変えると過去の記録と結びつかなくなる）。
VocabApp.registerDeck({
  id: "it",
  title: "ITエンジニアの英単語",
  order: 20,
  words: [
    { id: "it-01", term: "algorithm", meaning: "処理の手順", example: "This algorithm sorts the list quickly.", exampleJa: "このアルゴリズムはリストを速く並べ替える。", kana: "アルゴリズム", ipa: "ˈælɡərɪðəm" },
    { id: "it-02", term: "variable", meaning: "変数", example: "Store the user's name in a variable.", exampleJa: "利用者の名前を変数に入れておく。", kana: "ヴェリアブル", ipa: "ˈveriəbəl" },
    { id: "it-03", term: "function", meaning: "関数", example: "This function returns the total price.", exampleJa: "この関数は合計金額を返す。", kana: "ファンクション", ipa: "ˈfʌŋkʃən" },
    { id: "it-04", term: "debug", meaning: "不具合を直す", example: "I spent all morning debugging the code.", exampleJa: "午前中ずっとコードの不具合を直していた。", kana: "ディーバグ", ipa: "diːˈbʌɡ" },
    { id: "it-05", term: "bug", meaning: "不具合", example: "We found a bug in the login screen.", exampleJa: "ログイン画面に不具合が見つかった。", kana: "バグ", ipa: "bʌɡ" },
    { id: "it-06", term: "deploy", meaning: "公開する（デプロイする）", example: "We deploy the app every Friday.", exampleJa: "毎週金曜日にアプリをデプロイする。", kana: "ディプロイ", ipa: "dɪˈplɔɪ" },
    { id: "it-07", term: "repository", meaning: "保管場所（リポジトリ）", example: "Clone the repository to your computer.", exampleJa: "リポジトリを自分のパソコンに複製してください。", kana: "リパーザトーリー", ipa: "rɪˈpɑːzətɔːri" },
    { id: "it-08", term: "commit", meaning: "変更を記録する", example: "Don't forget to commit your changes.", exampleJa: "変更をコミットするのを忘れないで。", kana: "カミット", ipa: "kəˈmɪt" },
    { id: "it-09", term: "merge", meaning: "統合する", example: "The pull request was merged into main.", exampleJa: "そのプルリクエストは main に統合された。", kana: "マージ", ipa: "mɜːrdʒ" },
    { id: "it-10", term: "database", meaning: "データベース", example: "User data is saved in the database.", exampleJa: "利用者のデータはデータベースに保存される。", kana: "デイタベイス", ipa: "ˈdeɪtəbeɪs" },
    { id: "it-11", term: "server", meaning: "サーバー", example: "The server was down for an hour.", exampleJa: "サーバーが1時間止まっていた。", kana: "サーヴァー", ipa: "ˈsɜːrvər" },
    { id: "it-12", term: "request", meaning: "要求", example: "The browser sends a request to the server.", exampleJa: "ブラウザがサーバーに要求を送る。", kana: "リクウェスト", ipa: "rɪˈkwest" },
    { id: "it-13", term: "response", meaning: "応答", example: "The response took two seconds.", exampleJa: "応答に2秒かかった。", kana: "リスパーンス", ipa: "rɪˈspɑːns" },
    { id: "it-14", term: "interface", meaning: "接点、操作画面", example: "The new interface is easy to use.", exampleJa: "新しい操作画面は使いやすい。", kana: "インターフェイス", ipa: "ˈɪntərfeɪs" },
    { id: "it-15", term: "framework", meaning: "開発の枠組み", example: "Which framework does your team use?", exampleJa: "あなたのチームはどのフレームワークを使っていますか。", kana: "フレイムワーク", ipa: "ˈfreɪmwɜːrk" },
    { id: "it-16", term: "library", meaning: "再利用できる部品集", example: "This library makes it easy to draw charts.", exampleJa: "このライブラリを使うとグラフを簡単に描ける。", kana: "ライブレリー", ipa: "ˈlaɪbreri" },
    { id: "it-17", term: "compile", meaning: "機械語に翻訳する", example: "The code takes a minute to compile.", exampleJa: "そのコードはコンパイルに1分かかる。", kana: "カンパイル", ipa: "kəmˈpaɪl" },
    { id: "it-18", term: "execute", meaning: "実行する", example: "The script is executed every night.", exampleJa: "そのスクリプトは毎晩実行される。", kana: "エクスィキュート", ipa: "ˈeksɪkjuːt" },
    { id: "it-19", term: "parameter", meaning: "設定値、引数", example: "Change the parameter to adjust the speed.", exampleJa: "設定値を変えて速さを調整してください。", kana: "パラミター", ipa: "pəˈræmɪtər" },
    { id: "it-20", term: "authentication", meaning: "認証", example: "The app uses two-step authentication.", exampleJa: "そのアプリは2段階認証を使っている。", kana: "オーセンティケイション", ipa: "ɔːˌθentɪˈkeɪʃən" },
    { id: "it-21", term: "encrypt", meaning: "暗号化する", example: "Sensitive data should always be encrypted.", exampleJa: "重要なデータは必ず暗号化すべきだ。", kana: "インクリプト", ipa: "ɪnˈkrɪpt" },
    { id: "it-22", term: "backup", meaning: "予備の複製", example: "Make a backup before you update the system.", exampleJa: "システムを更新する前にバックアップを取ってください。", kana: "バックアップ", ipa: "ˈbækʌp" },
    { id: "it-23", term: "update", meaning: "更新する", example: "Please update the app to the latest version.", exampleJa: "アプリを最新版に更新してください。", kana: "アップデイト", ipa: "ʌpˈdeɪt" },
    { id: "it-24", term: "version", meaning: "版", example: "This feature is available in version 2.0.", exampleJa: "この機能はバージョン2.0で使える。", kana: "ヴァージョン", ipa: "ˈvɜːrʒən" },
    { id: "it-25", term: "specification", meaning: "仕様（書）", example: "Read the specification before you start coding.", exampleJa: "コードを書き始める前に仕様書を読んで。", kana: "スペスィフィケイション", ipa: "ˌspesɪfɪˈkeɪʃən" },
    { id: "it-26", term: "requirement", meaning: "要件", example: "The client changed the requirements again.", exampleJa: "取引先がまた要件を変えた。", kana: "リクワイアメント", ipa: "rɪˈkwaɪərmənt" },
    { id: "it-27", term: "implement", meaning: "実装する", example: "We implemented the search feature last week.", exampleJa: "先週、検索機能を実装した。", kana: "インプリメント", ipa: "ˈɪmplɪment" },
    { id: "it-28", term: "test", meaning: "試験する、テスト", example: "Run the tests before you push.", exampleJa: "push する前にテストを実行して。", kana: "テスト", ipa: "test" },
    { id: "it-29", term: "review", meaning: "見直し、レビュー", example: "My code is waiting for review.", exampleJa: "私のコードはレビュー待ちだ。", kana: "リヴュー", ipa: "rɪˈvjuː" },
    { id: "it-30", term: "maintenance", meaning: "保守、メンテナンス", example: "The site is closed for maintenance tonight.", exampleJa: "今夜はメンテナンスのためサイトを閉じる。", kana: "メインテナンス", ipa: "ˈmeɪntənəns" }
  ]
});
