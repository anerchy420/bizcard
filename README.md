# 名刺・連絡先管理ツール

名刺情報とメール連絡履歴を一元管理する、買い切り・自社サーバー版の名刺管理ツールです。
外部クラウドAPI（OCR・メール等）には依存せず、購入者のサーバー上で
`docker compose up` するだけで動作することを目指しています。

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
- [ ] Googleカレンダー等の外部カレンダー連携 — 見送り（本製品の「外部クラウド非依存」
      方針と衝突するため。会議URL/日時の抽出表示までに留めている）
- [ ] チーム共有・会社単位グルーピングの強化 — 未着手（`Role` は定義済み）

## セットアップ手順（Docker Compose・本番想定）

購入者が自社サーバーにそのままデプロイする想定の手順です。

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
手前に立てる必要があります（本リポジトリには含まれていません）。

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

動作確認済み: `npx tsc --noEmit`（エラー0件）、`npm run build`、standaloneビルドでの
instrumentation hook起動確認、実DB（PostgreSQL 16）に対するmigrate・登録・検索・OCR・
CSVエクスポート/インポート、実IMAPサーバー（Dovecot）に対するメール同期・連絡先への
自動紐付け・会議URL/日時抽出・署名からの空欄項目自動反映、Slack Webhook通知の一連の動作。

## ディレクトリ構成（実装済み範囲）

```
src/
├── middleware.ts               # /contacts, /api/contacts の認証保護
├── app/
│   ├── setup/page.tsx          # 初回管理者アカウント作成（ユーザー0件のときのみ）
│   ├── login/page.tsx          # ログイン
│   ├── settings/mail/page.tsx  # IMAP/SMTP接続設定・手動同期
│   ├── contacts/
│   │   ├── page.tsx            # 一覧（検索・カード/テーブル切替・ページング・CSV）
│   │   ├── new/page.tsx        # 新規登録（画像アップロード+OCR対応）
│   │   └── [id]/
│   │       ├── page.tsx        # 詳細（名刺画像・履歴表示・追加）
│   │       └── edit/page.tsx   # 編集フォーム
│   └── api/
│       ├── auth/[...nextauth]/route.ts
│       ├── setup/route.ts
│       ├── mail/
│       │   ├── account/route.ts           # IMAP/SMTP接続情報の登録・取得
│       │   └── sync/route.ts              # メール手動同期（自動同期は別途スケジューラが実行）
│       └── contacts/
│           ├── route.ts                   # GET(検索/一覧) / POST(新規作成)
│           ├── ocr/route.ts               # 名刺画像アップロード+OCR
│           ├── export/route.ts            # CSVエクスポート
│           ├── import/route.ts            # CSVインポート
│           └── [id]/
│               ├── route.ts               # GET / PATCH / DELETE
│               └── interactions/route.ts  # 連絡履歴の追加
├── components/
│   ├── auth/                   # LoginForm, SetupForm, HeaderNav
│   ├── mail/                   # MailAccountForm
│   └── contacts/                # ContactForm, ContactList, CsvImportExport 等
├── instrumentation.ts           # サーバー起動時にメール自動同期スケジューラを起動
├── lib/
│   ├── auth.ts                 # NextAuth設定（Credentials Provider）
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
- 送信元一致（＝相手が送ったメール）の場合のみ、メール署名欄から会社名・役職・電話番号の
  候補を抽出し、連絡先の**空欄の項目にのみ**自動反映します（`src/lib/mail/extractSignature.ts`）。
  既に入力済みの項目を上書きすることはありません。
- 自己署名証明書を使った社内IMAPサーバーに接続する場合は、`.env`の
  `MAIL_TLS_REJECT_UNAUTHORIZED=false` で証明書検証を無効化できます（信頼できるネットワーク内
  でのみ使用してください）。

## フォロー漏れ通知について

- 連絡先一覧画面では、次回アクション予定日を過ぎている「フォロー漏れ」件数をバナー表示し、
  「フォロー漏れのみ」ボタンで絞り込めます（外部連携なしで完結するアプリ内通知）。
- `.env`に`SLACK_WEBHOOK_URL`を設定すると、フォロー漏れが存在する場合に1日1回Slackへ
  サマリーを通知します（`src/lib/notify/followups.ts`）。未設定時はアプリ内表示のみで、
  Slack連携なしでも通常運用に支障はありません。

## 既知の課題

- **npm audit**: Next.js 14系の最新（14.2.35）でもNext.js自体の複数のCVEが
  `npm audit` で報告されます。修正には Next.js 16 系へのメジャーアップグレード
  （App Routerの破壊的変更を伴う）が必要なため、本パッケージでは未対応です。
  本番投入前に影響を確認の上、必要に応じてアップグレードを検討してください。
  また `next-auth` が（本アプリでは使用していない）メール認証プロバイダ用に
  `nodemailer` を依存に含んでおり、そちらのCVEも合わせて報告されます。
  本アプリはCredentialsProvider（メール/パスワード）のみを使用しており
  `nodemailer` のコードパスは呼び出されません。
- チーム共有（複数ユーザーでの連絡先共有・権限管理）は `Role`（ADMIN/MEMBER）を
  定義済みですが、UI・API側の権限制御は未実装です。現状は全ログインユーザーが
  全連絡先を閲覧・編集できます。
- メール自動同期スケジューラはアプリのNode.jsプロセス内`setInterval`で動作するため、
  プロセス再起動直後は次の同期まで最大`MAIL_SYNC_INTERVAL_MINUTES`分待つ形になります
  （即時同期したい場合は「今すぐ同期する」ボタンを使用してください）。
- 会議URL/日時・署名の抽出は正規表現ベースのヒューリスティックです。フォーマットが
  大きく異なるメールでは検出できない、または誤検出する場合があります。

## 次にやること（推奨の順番）

1. **チーム共有の権限制御**: `Role` に応じたAPIアクセス制御、担当者ごとの
   連絡先フィルタなど。
2. **リバースプロキシ・HTTPS手順書**: nginx + Let's Encrypt の具体的な設定例を追加する。
3. **Googleカレンダー連携**（任意機能として検討）: 抽出した会議情報をカレンダーへ
   書き込みたいという要望があれば、購入者自身のGoogle Cloud OAuthアプリ登録を前提に
   オプション機能として追加する（本製品の外部クラウド非依存という既定方針とは別枠）。
