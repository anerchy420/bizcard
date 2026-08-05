# 名刺・連絡先管理ツール

名刺情報とメール連絡履歴を一元管理する、買い切り・自社サーバー版の名刺管理ツールです。
外部クラウドAPI（OCR・メール等）には依存せず、購入者のサーバー上で
`docker compose up` するだけで動作することを目指しています。

- 製品紹介・スクリーンショット: [docs/PRODUCT.md](docs/PRODUCT.md)
- **セットアップ手順書（購入〜本番稼働まで）**: [docs/SETUP_GUIDE.md](docs/SETUP_GUIDE.md)
- HTTPS化手順書: [docs/HTTPS_SETUP.md](docs/HTTPS_SETUP.md)
- 使用許諾契約書たたき台: [EULA.md](EULA.md)
- BOOTH販売ページ用テキスト・価格の提案（販売者向け、購入者には非公開）:
  [docs/BOOTH_LISTING.md](docs/BOOTH_LISTING.md)

## 現在の実装状況

- [x] 連絡先の登録・一覧・検索・詳細・編集・削除
- [x] タグ付け、次回アクション予定日
- [x] 連絡履歴（InteractionLog）の記録
- [x] 認証（NextAuth・メール/パスワード）— 初回起動時に管理者アカウントを作成する
      `/setup` 画面あり。それまでは他のどの画面にもアクセスできない
- [x] 名刺OCR（Tesseract.js・セルフホスト）— 画像アップロード → 日本語/英語で
      自動読み取り → フォームに候補入力（必ず人間の確認・修正を挟む）
- [x] CSVエクスポート/インポート（メールアドレス一致で更新、なければ新規作成）
- [x] メール連携（汎用IMAP・クラウド非依存）— 「メール連携」設定画面から接続情報を登録し、
      名刺の登録メールアドレスと一致するメールを自動的に連絡先へ紐付け
- [x] メール自動同期（アプリ内蔵スケジューラ、既定15分間隔。cron等の追加インフラ不要）
- [x] メール本文からの会議URL・日時候補の抽出表示（Zoom/Google Meet/Teams/Webex等）
- [x] メール署名欄からの会社名・役職・電話番号の抽出 → 連絡先の空欄項目のみ自動反映
- [x] Slack Webhook通知（任意機能）— フォロー漏れがある場合に1日1回通知。未設定でも
      アプリ内の「フォロー漏れのみ」フィルタ・バナー表示だけで完結する
- [x] メール署名から未登録の送信元を新規連絡先として自動登録（会社名または役職が
      読み取れた場合のみ。ノイズになりやすい自動送信メールは除外）
- [x] 連絡先の重複登録防止（同じメールアドレスの手動/OCR登録時に警告し、既存連絡先への
      導線を表示。CSVインポート・メール連携経由は元から重複させない設計）
- [x] 会社単位のグルーピング表示（`/companies`一覧・詳細で同じ会社の担当者をまとめて表示）
- [x] チーム共有・Role権限制御 — ADMINのみメンバー追加・権限変更・削除が可能な
      ユーザー管理画面（`/settings/users`）。連絡先データベース自体は全ログインユーザーで共有
- [x] ダッシュボード（`/dashboard`）— 連絡先総数・取引先数・今月の新規連絡先数・
      今月の連絡履歴数・フォロー漏れ件数・担当者数の多い取引先を可視化
- [x] nginx + Let's EncryptによるHTTPS化手順書（[docs/HTTPS_SETUP.md](docs/HTTPS_SETUP.md)）
- [ ] Googleカレンダー等の外部カレンダー連携 — 見送り（本製品の「外部クラウド非依存」
      方針と衝突するため。会議URL/日時の抽出表示までに留めている）

## セットアップ手順（Docker Compose・本番想定）

購入者が自社サーバーにそのままデプロイする想定の手順です。バックアップ運用や
トラブルシューティングまで含めた詳細版は
[docs/SETUP_GUIDE.md](docs/SETUP_GUIDE.md) を参照してください。

```bash
cp .env.example .env
# .env を編集する。最低限、以下は必ず変更してください。
#   DB_PASSWORD, NEXTAUTH_SECRET (openssl rand -base64 32 などで生成)
#   NEXTAUTH_URL は実際に公開するURLに合わせる

docker compose up -d --build
```

初回起動後、コンテナ内でマイグレーションを実行します。

```bash
docker compose exec app npx prisma migrate deploy
```

ブラウザで `http://localhost:3000`（またはリバースプロキシ配下のURL）にアクセスすると、
ユーザーが1人も存在しないため自動的に `/setup` へ案内されます。ここで最初の管理者
アカウント（メールアドレス・パスワード）を作成してください。2人目以降のログインは
通常の `/login` から行います。

名刺OCR用の言語データ（日本語・英語）はDockerイメージのビルド時に取得・同梱されるため、
コンテナ実行時はインターネット接続なし（閉域網）でもOCRを含めて動作します。

HTTPS化・独自ドメインでの公開には別途 nginx + Let's Encrypt 等のリバースプロキシを
手前に立てる必要があります。具体的な設定例は [docs/HTTPS_SETUP.md](docs/HTTPS_SETUP.md)
を参照してください。

## ローカル開発

```bash
npm install
cp .env.example .env
# .env の DATABASE_URL をローカルのPostgreSQLに合わせて編集

npx prisma generate
npx prisma migrate dev

# OCRの言語データをダウンロード（初回のみ・以後は再ダウンロード不要）
npm run ocr:setup

npm run dev
# http://localhost:3000 → 未セットアップなら /setup、未ログインなら /login にリダイレクト
```

単体テスト（DBやIMAPサーバーが無くても実行可能。会議/署名抽出のヒューリスティック、
暗号化のラウンドトリップ、バリデーションスキーマをカバー）:

```bash
npm test
```

動作確認済み: `npx tsc --noEmit`（エラー0件）、`npm test`（全31件パス）、
`DATABASE_URL`未設定の状態での`npm run build`（下記「Docker実起動検証で見つかった
不具合」参照）、Dockerビルドと同等の手順をクリーンなコンテナで再現した検証ビルド、
standaloneビルドでの
instrumentation hook起動確認、実DB（PostgreSQL 16）に対するmigrate・登録・検索・OCR・
CSVエクスポート/インポート、実IMAPサーバー（Dovecot）に対するメール同期・連絡先への
自動紐付け・会議URL/日時抽出・署名からの空欄項目自動反映・未登録送信者の新規連絡先自動作成
（ノイズメールの除外含む）、Slack Webhook通知、連絡先の重複登録防止、会社グルーピング画面、
ADMIN/MEMBER権限制御（最後の管理者の降格・削除防止を含む）、ダッシュボード、
実ブラウザ（Playwright）でのUI目視確認（モバイル表示のヘッダー崩れを発見・修正済み）
の一連の動作。

## ディレクトリ構成（実装済み範囲）

```
src/
├── middleware.ts               # /contacts, /api/contacts の認証保護
├── app/
│   ├── setup/page.tsx          # 初回管理者アカウント作成（ユーザー0件のときのみ）
│   ├── login/page.tsx          # ログイン
│   ├── dashboard/page.tsx      # 統計ダッシュボード
│   ├── companies/
│   │   ├── page.tsx            # 会社一覧（検索）
│   │   └── [id]/page.tsx       # 会社詳細（担当者一覧）
│   ├── settings/
│   │   ├── mail/page.tsx       # IMAP/SMTP接続設定・手動同期
│   │   └── users/page.tsx      # メンバー管理（ADMIN限定）
│   ├── contacts/
│   │   ├── page.tsx            # 一覧（検索・カード/テーブル切替・ページング・CSV・フォロー漏れ絞込）
│   │   ├── new/page.tsx        # 新規登録（画像アップロード+OCR対応）
│   │   └── [id]/
│   │       ├── page.tsx        # 詳細（名刺画像・履歴表示・追加・会社リンク）
│   │       └── edit/page.tsx   # 編集フォーム
│   └── api/
│       ├── auth/[...nextauth]/route.ts
│       ├── setup/route.ts
│       ├── users/
│       │   ├── route.ts                   # GET(一覧)/POST(作成) ※ADMIN限定
│       │   └── [id]/route.ts              # PATCH(権限変更)/DELETE ※ADMIN限定
│       ├── mail/
│       │   ├── account/route.ts           # IMAP/SMTP接続情報の登録・取得
│       │   └── sync/route.ts              # メール手動同期（自動同期は別途スケジューラが実行）
│       └── contacts/
│           ├── route.ts                   # GET(検索/一覧/フォロー漏れ) / POST(新規作成・重複チェック)
│           ├── ocr/route.ts               # 名刺画像アップロード+OCR
│           ├── export/route.ts            # CSVエクスポート
│           ├── import/route.ts            # CSVインポート
│           └── [id]/
│               ├── route.ts               # GET / PATCH / DELETE
│               └── interactions/route.ts  # 連絡履歴の追加
├── components/
│   ├── auth/                   # LoginForm, SetupForm, HeaderNav
│   ├── mail/                   # MailAccountForm
│   ├── settings/                # UserManagement
│   └── contacts/                # ContactForm, ContactList, CsvImportExport 等
├── instrumentation.ts           # サーバー起動時にメール自動同期スケジューラを起動
├── lib/
│   ├── auth.ts                 # NextAuth設定（Credentials Provider）
│   ├── requireAdmin.ts          # ADMIN限定APIの共通ガード
│   ├── crypto.ts                # IMAP/SMTPパスワードの暗号化(AES-256-GCM)
│   ├── prisma.ts
│   ├── ocr/                    # tesseract.ts(OCR実行), extract.ts(項目抽出ヒューリスティック)
│   ├── mail/
│   │   ├── sync.ts             # IMAP同期・連絡先への自動紐付け(imapflow)
│   │   ├── scheduler.ts        # アプリ内蔵の定期実行(setInterval)
│   │   ├── extractMeeting.ts   # 本文からの会議URL/日時候補の抽出
│   │   └── extractSignature.ts # 署名欄からの会社名/役職/電話番号候補の抽出
│   ├── notify/
│   │   ├── slack.ts            # Slack Webhook送信
│   │   └── followups.ts        # フォロー漏れ検出・Slack通知（1日1回）
│   └── validation/             # zodスキーマ（OCR結果・メール設定もこの形式で受け渡す）
└── types/
```

## 名刺OCRについて

- Tesseract.js（WASM版、Node.js上で動作）を使用し、外部クラウドOCR APIには依存しません。
- 日本語+英語の学習済みモデルをあらかじめダウンロードし、ローカルパス（`OCR_LANG_PATH`）から
  読み込みます。Dockerイメージにはビルド時に同梱されるため、実行時は完全にオフラインで動作します。
- 斜め・縦（90度単位で回転した写真）に撮影された名刺は、アップロード時に2段階で
  向きを補正してからOCRします。1) EXIFの向き補正＋投影プロファイル法による傾き補正
  （±90度の範囲で軸を検出、`src/lib/ocr/deskew.ts`、`sharp`使用）で傾き・90度回転を
  補正し、2) 補正後の画像とその180度回転版の両方でOCRを実行し、Tesseractの読み取り
  確信度が高い方を採用することで正立/倒立を判定します（`src/lib/ocr/orientation.ts`）。
  幾何学的な投影のみでは「軸」は分かっても180度どちらが正立かまでは判定できないため、
  実際のOCR結果の確信度で最終判定する2段構成にしています。補正後の画像がプレビュー・
  詳細画面にも保存されます。
- 複数枚の名刺をまとめて処理したい場合は、新規登録画面で「名刺をまとめてアップロード」を
  選ぶと、複数画像を一度に選択してOCR下書きを作成し、内容を確認しながらまとめて登録できます
  （1枚の写真に複数の名刺が写っているケースの自動検出・分割には対応していません）。
- 名刺に自社のロゴ・社名が印刷されている場合に誤って取引先の会社名として抽出されるのを防ぐため、
  ADMINが「自社情報」設定画面（`/settings/organization`）で自社名を登録しておくと、
  OCRの会社名抽出候補から除外されます。同じ除外リストはメール署名からの会社名抽出
  （後述）にも適用されます。
- 机や床の上に置いて撮影した名刺は、背景が広く写り込んでいるとOCR精度が落ちるため、
  傾き補正の前に背景と名刺の境界を検出して名刺部分だけを自動トリミングします
  （`sharp`の`trim()`を使用）。名刺が画面いっぱいに写っていて背景がほとんど無い場合は
  誤ってトリミングしすぎないよう、切り出し後の面積が極端に小さくなるケースは元画像の
  まま処理します。また、傾き検出も単純な明暗ではなく局所的な濃淡差（エッジ強度）を
  基準にすることで、背景色が名刺の白地より暗い場合に背景ごと「文字」として誤検出し
  傾きを見誤る問題を避けています。完全な四隅検出・射影変換（台形補正）までは行って
  いないため、背景が斜めに残ることはありますが、文字部分の傾き補正とOCR精度は
  実際の撮影を模した高解像度画像で確認済みです。
- 抽出結果はあくまで「候補」です。誤読（特にメールアドレスなど）が起こり得るため、
  登録前に必ずフォーム上で内容を確認・修正する運用を前提にしています。
- 精度をさらに上げたい場合は、`src/lib/ocr/tesseract.ts` を差し替えることで
  PaddleOCR等の別エンジン（別コンテナのAPI経由）に置き換え可能な構成にしています。

## メール連携について

- Gmail等の特定クラウドAPIには依存せず、汎用IMAP（受信）で接続します。社内メールサーバー、
  さくらのメールボックス等、IMAP対応であれば購入者が任意のサーバーを設定できます。
- ログイン後「メール連携」画面（`/settings/mail`）からIMAP（必須）とSMTP（任意・将来の
  返信機能用に予約）の接続情報を登録します。パスワードは`MAIL_CREDENTIAL_ENC_KEY`を鍵に
  AES-256-GCMで暗号化してDBに保存し、平文では保持しません。
- 1つのログインアカウントで複数のメールアドレス（会社用・個人用等）を登録できます。
  「別のメールアドレスを追加する」からプロファイルを追加し、それぞれ個別に同期・編集・
  削除できます。全プロファイルが同じ連絡先データベースに対して自動紐付けを行います。
- 「今すぐ同期する」ボタン、または`MAIL_SYNC_INTERVAL_MINUTES`（既定15分）ごとの自動同期で、
  INBOX・Sent等の主要フォルダから直近のメール（初回は180日分、以降は前回同期時刻を起点）を
  取得し、送信元/宛先/CCのメールアドレスが連絡先の登録メールアドレスと一致すれば
  `EmailThread`として自動的に紐付けます。紐付けられたメールは連絡先詳細ページの
  「メール履歴」に一覧表示されます。
- 自動同期はcron等の別プロセスを追加せず、常駐するNext.jsサーバープロセス内で
  `setInterval`により実行します（`src/instrumentation.ts` → `src/lib/mail/scheduler.ts`）。
  `MAIL_SYNC_INTERVAL_MINUTES=0`以下で無効化し、手動同期のみの運用にもできます。
- メール本文からWeb会議URL（Zoom/Google Meet/Teams/Webex等）と日時表記の候補を検出し、
  メール履歴に表示します（`src/lib/mail/extractMeeting.ts`）。ヒューリスティックによる
  候補表示のみで、Googleカレンダー等外部サービスへの自動書き込みは行いません。
- 検出した会議情報は「会議情報」画面（`/meetings`）でも横断的に確認できます。今後の
  予定と過去の履歴を分けて一覧表示し、各連絡先の詳細ページへのリンクもつけています。
  MEMBERは自分が作成した連絡先分のみ、ADMINは全メンバー分をまとめて確認できます。
- 送信元一致（＝相手が送ったメール）の場合のみ、メール署名欄から会社名・役職・電話番号の
  候補を抽出し、連絡先の**空欄の項目にのみ**自動反映します（`src/lib/mail/extractSignature.ts`）。
  既に入力済みの項目を上書きすることはありません。返信メールの引用記号（`>`）や
  箇条書きの装飾記号（`■`等）は会社名候補として抽出する前に取り除き、句読点を含む
  文章（「〜株式会社の田中と申します。」等）は会社名の候補として扱いません。また、
  「自社情報」設定で登録した自社名も除外されます（OCRと共通のロジック）。
- 送信元のメールアドレスがどの連絡先とも一致しない場合、署名欄から**会社名または役職の
  どちらかが読み取れたときに限り**新規連絡先として自動登録します。`noreply@`等の
  自動送信アドレスは最初から対象外です。自動登録された連絡先にはその旨がメモ欄に
  記録されるため、後から一覧で見分けて内容を確認できます。
- 自己署名証明書を使った社内IMAPサーバーに接続する場合は、`.env`の
  `MAIL_TLS_REJECT_UNAUTHORIZED=false` で証明書検証を無効化できます（信頼できるネットワーク内
  でのみ使用してください）。

## 重複防止について

- **会社（取引先）**: `Company.name`にDBレベルのユニーク制約があり、登録経路を問わず
  同名の会社が重複作成されることはありません。
- **連絡先（個人）**: CSVインポートとメール署名からの自動反映は、いずれもメールアドレス
  一致で既存連絡先を更新する（新規作成しない）設計です。手動登録・OCR登録経由
  （`POST /api/contacts`）では、同じメールアドレスの連絡先が既に存在する場合は
  409エラーを返し、フォーム側で既存連絡先へのリンクと「重複を承知で別の連絡先として
  登録する」の選択肢を表示します。
- **メール履歴（EmailThread）**: `messageId`のユニーク制約により、同じメールを
  何度同期しても重複登録されません（upsert）。
- **Slack通知**: 1日1回までに制限しています。最終通知日時を`NotificationState`
  テーブルに保存しているため、プロセス再起動をまたいでも同日中に再送されません。
  Slack送信が失敗した場合は「通知済み」に更新せず、次回チェック時に再送を試みます。

## フォロー漏れ通知について

「フォロー漏れ」は次の**いずれか**に該当する連絡先です（`src/lib/notify/followups.ts`）。

1. 「次回アクション予定日」を手動で設定していて、その日付を過ぎている
2. メール連携で同期した結果、相手からの最後の受信メールに対して`UNREPLIED_THRESHOLD_DAYS`
   （`.env`で設定、既定3日）日数以上、誰も返信していない
   （チームで連絡先DBを共有している場合、他のメンバーが返信していれば対象外になります）

- 連絡先一覧画面では該当件数をバナー表示し、「フォロー漏れのみ」ボタンで絞り込めます
  （外部連携なしで完結するアプリ内通知）。カード表示・テーブル表示のどちらでも、
  未返信が理由の場合は該当メールの受信日が表示されます。
- `.env`に`SLACK_WEBHOOK_URL`を設定すると、フォロー漏れが存在する場合に1日1回Slackへ
  サマリーを通知します。未設定時はアプリ内表示のみで、Slack連携なしでも通常運用に
  支障はありません。
- メール連携を設定していない場合は1.の基準のみで判定されます（従来通りの動作）。

## Docker実起動検証で見つかった不具合（修正済み）

自社サーバー配布を前提とする本製品にとって「クリーンな環境でのDockerビルドが
成功するか」は最重要項目のため、`npm run build` をローカルの動作確認済みDB接続を
使わずに、まっさらな状態から再現して検証しました。結果、以下の不具合が見つかり
修正しています。

- **問題**: `/setup`・`/dashboard`・`/contacts`・`/companies`・連絡先詳細等、
  Prismaでデータを取得するページの一部が、Next.jsの自動判定により静的ページとして
  ビルド時にプリレンダリングされていました。ローカル開発時は`DATABASE_URL`を
  シェルで指定していたため`npm run build`自体は通ってしまい見過ごされていましたが、
  この状態で本番ビルド（`next start`）すると、これらのページは**ビルド時点の
  スナップショットが固定表示され続け、以後の登録・更新が画面に反映されない**という
  重大な不具合になり得るものでした。また`DATABASE_URL`を持たない環境（＝Dockerの
  ビルドステージ）では`npm run build`自体が失敗していました。
- **修正**: 対象ページ・APIルートに`export const dynamic = "force-dynamic"`を明示し、
  常にリクエスト時にレンダリングされるようにしました。これによりDBの状態が確実に
  画面へ反映されるようになり、`DATABASE_URL`未設定でも`npm run build`が成功するように
  なりました。
- **検証方法**: このサンドボックス環境ではDocker Hub（`docker.io`）への接続が
  ネットワークポリシーでブロックされていたため、到達可能な別のベースイメージ
  （`mcr.microsoft.com/devcontainers/base:ubuntu`）上にNode.js 20を導入し、
  実際の`Dockerfile`と同じ手順（`npm ci` → `npx prisma generate` → `npm run build`
  → `npm run ocr:setup`）をマルチステージで再現するクリーンビルドで確認しました。

さらに、ビルドしたイメージを実際に起動し（`--network host`でホスト上のPostgreSQLへ
接続）、ログイン・ダッシュボード・連絡先一覧が生きたDBの内容を返すことを確認する過程で、
**もう1件**不具合が見つかりました。

- **問題**: `tesseract.js-core`が`.wasm`本体をrequireではなく実行時に動的ロードする
  ため、Next.jsのstandalone出力の依存トレース（`@vercel/nft`）がこれを検出できず、
  `.js`ローダーだけがコピーされ`.wasm`本体（数MB〜数十MB）が欠落していました。
  ビルド自体は成功するため気づきにくく、実際にDockerコンテナ内で名刺画像をアップロード
  してはじめて`ENOENT`エラーでOCRが失敗することが判明しました。
- **修正**: `Dockerfile`のrunnerステージで`node_modules/tesseract.js-core`と
  `node_modules/tesseract.js`をbuilderステージから完全な形で明示的にコピーするよう
  追加しました。修正後、同じコンテナで実際に名刺画像OCRが成功することを確認済みです。

さらに**3件目**、購入者が実際にサーバーへデプロイした際に発覚した不具合を修正しています
（このサンドボックスではDocker Hubがブロックされているため`node:20-alpine`実機での
検証ができず、上記2件のようなクリーンビルド検証では再現できなかったものです）。

- **問題**: `node:20-alpine`はAlpine Linux 3.17以降をベースにしており、既定のOpenSSLが
  1.1系から3.0系に変わっています。しかしPrismaのクエリエンジンは既定では
  OpenSSL 1.1系を前提とする`linux-musl`ターゲットのバイナリのみを生成するため、
  実行時に`Error loading shared library libssl.so.1.1: No such file or directory`で
  起動に失敗し、`/setup`や`/login`など全ページで`PrismaClientInitializationError`に
  よるサーバーエラーになっていました。
- **修正**: `prisma/schema.prisma`の`generator client`に
  `binaryTargets = ["native", "linux-musl", "linux-musl-openssl-3.0.x"]`を追加して
  OpenSSL 3.0系に対応したエンジンも生成されるようにし、`Dockerfile`のrunnerステージで
  `apk add --no-cache openssl`を実行して実行時にlibssl.so.3を確実に用意するようにしました。

さらに**4件目**、同じ実機デプロイの中で発覚した不具合です。上記の修正で起動はできる
ようになったものの、初回セットアップ手順にある`docker compose exec app npx prisma
migrate deploy`が別のエラーで失敗しました。

- **問題**: Next.jsのstandalone出力は本番実行に必要な依存のみをトレースしてコピーする
  ため、`prisma`パッケージ（マイグレーション等を行うCLI本体、devDependencies）が
  ランナーイメージに含まれていませんでした。そのため`npx prisma`実行時にローカルの
  Prisma CLIが見つからず、npmレジストリから**最新のメジャーバージョン**（v7系）を
  その場で取得してしまい、本プロジェクトが使うv5系のスキーマ記法
  （`datasource`ブロックの`url`指定）がv7では廃止されているため
  `Prisma schema validation - (get-config wasm)`エラーで失敗していました。
- **修正**: `Dockerfile`のrunnerステージで、builderステージにある
  `node_modules/prisma`・`node_modules/@prisma`（エンジンバイナリ含む）を
  明示的にコピーするようにしました。これにより`npx prisma`はネットワーク経由の
  取得なしにローカルのv5系CLIを解決するようになります（閉域網でのマイグレーション
  実行にも必要な修正です）。
- **追加の問題（同修正の直後に発覚）**: `node_modules/.bin/prisma`は実体が
  `../prisma/build/index.js`へのシンボリックリンクですが、これをそのまま
  builderステージから`COPY --from=builder`でコピーすると、Dockerのcross-stage
  COPYがリンク先の実ファイル内容へ展開してしまい、シンボリックリンクとしては
  コピーされませんでした。その結果、CLIが内部で`__dirname`基準に読み込む
  `prisma_schema_build_bg.wasm`等の相対パス解決が、コピー先の物理的な配置
  （`node_modules/.bin/`）を基準にしてしまい、`ENOENT`エラーで起動できませんでした。
- **修正**: builderステージからのコピーはやめ、runnerステージ内で
  `RUN ln -s ../prisma/build/index.js ./node_modules/.bin/prisma`により
  シンボリックリンクをその場で作成するようにしました。ローカルで同じ構成
  （`node_modules/prisma`・`@prisma`のみを再現し、その場でシンボリックリンクを
  作成）を再現し、`npx prisma --version`が正しくローカルのv5.22.0を解決する
  ことを確認済みです。

さらに**5件目**、実際に購入者が名刺画像をアップロードして発覚した不具合です
（「名刺のプレビューができません」）。

- **問題**: 名刺画像は`public/uploads/`配下に保存し、`/uploads/<ファイル名>`という
  URLで配信していました。しかしNext.jsのstandalone/本番モードの静的ファイル配信は、
  `public`フォルダの一覧をサーバー起動時に一度だけスキャンして内部の`Set`に
  保持する実装になっており（`next dev`の開発モードは毎回ディスクを見るため
  この問題は再現しませんでした）、サーバー起動後にアップロードされたファイルは
  その一覧に存在しないため常に`404`となり、プレビュー画像が表示できませんでした。
  ローカルで`next build`した成果物を実際に`standalone`モードで起動し、ブラウザで
  名刺画像をアップロードして初めて再現・特定できた不具合です。
- **修正**: 名刺画像の保存先を`public/`配下から独立した`uploads/cards/`
  ディレクトリに変更し、`/api/uploads/[filename]`という認証付きAPIルート経由で
  リクエストの都度ディスクから読み出して配信するようにしました
  （`src/lib/uploads.ts`、`src/app/api/uploads/[filename]/route.ts`）。これにより
  Next.jsの静的ファイル一覧の事前スキャンに依存せず、アップロード直後の画像も
  確実に配信されるようになります。`docker-compose.yml`のボリュームマウント先も
  `/app/public/uploads`から`/app/uploads`に変更しました。実際に本番相当の
  standaloneサーバーを起動し、ブラウザ操作で名刺登録〜プレビュー表示〜連絡先詳細
  ページでの画像表示までを確認済みです。

さらに**6件目**、上記の修正の副作用で発生した不具合です。購入者の実サーバーで
`docker compose up -d --build`を実行したところ、`COPY --from=builder /app/public
./public: not found`でDockerビルド自体が失敗しました。

- **問題**: 5件目の修正で`public/uploads/`配下のファイル（`.gitkeep`含む）を
  すべて削除した結果、Gitが`public/`配下のファイルを1つも追跡しなくなり、
  `public/`ディレクトリごとGit管理外になっていました。Gitは空ディレクトリを
  追跡しないため、`git clone`／`git pull`した直後の環境には`public/`
  ディレクトリ自体が存在せず、`Dockerfile`の`COPY --from=builder /app/public
  ./public`が失敗していました。開発時の作業ディレクトリには変更前からの
  空フォルダが物理的に残っていたため、ローカルでは再現せず見落としていました。
- **修正**: `public/.gitkeep`を追加し、`public/`ディレクトリをGit管理下に
  戻しました。実際に`git clone`で全く新しい作業コピーを作り、`public/`が
  存在することを確認済みです。

## 既知の課題

- **npm audit**: Next.js 14系の最新（14.2.35）でもNext.js自体の複数のCVEが
  `npm audit` で報告されます。修正には Next.js 16 系へのメジャーアップグレード
  （App Routerの破壊的変更を伴う）が必要なため、本パッケージでは未対応です。
  本番投入前に影響を確認の上、必要に応じてアップグレードを検討してください。
  また `next-auth` が（本アプリでは使用していない）メール認証プロバイダ用に
  `nodemailer` を依存に含んでおり、そちらのCVEも合わせて報告されます。
  本アプリはCredentialsProvider（メール/パスワード）のみを使用しており
  `nodemailer` のコードパスは呼び出されません。
- チーム共有は「ADMINのみメンバー管理ができる」レベルの権限制御までで、連絡先データ自体
  への担当者別アクセス制御（自分が作成した連絡先だけ見せる、等）は未実装です。ログイン
  さえしていればMEMBERも全連絡先を閲覧・編集できます（意図的な設計：チームで1つの
  連絡先データベースを共有する、という要件に基づく）。
- メール自動同期スケジューラはアプリのNode.jsプロセス内`setInterval`で動作するため、
  プロセス再起動直後は次の同期まで最大`MAIL_SYNC_INTERVAL_MINUTES`分待つ形になります
  （即時同期したい場合は「今すぐ同期する」ボタンを使用してください）。
- 会議URL/日時・署名の抽出は正規表現ベースのヒューリスティックです。フォーマットが
  大きく異なるメールでは検出できない、または誤検出する場合があります。

## 次にやること（推奨の順番）

1. **担当者ベースのアクセス制御**: `Role`に加えて「自分が作成した連絡先のみ」等の
   きめ細かい権限モデルが必要であれば追加する。
2. **Googleカレンダー連携**（任意機能として検討）: 抽出した会議情報をカレンダーへ
   書き込みたいという要望があれば、購入者自身のGoogle Cloud OAuthアプリ登録を前提に
   オプション機能として追加する（本製品の外部クラウド非依存という既定方針とは別枠）。
