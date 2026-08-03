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
- [ ] メール連携（IMAP/SMTP自動紐付け）— スキーマ（`MailAccount` / `EmailThread`）のみ定義済み、未実装
- [ ] Slack Webhook通知 — 未着手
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

動作確認済み: `npx tsc --noEmit`（エラー0件）、`npm run build`、実DB（PostgreSQL 16）に対する
migrate・登録・検索・OCR・CSVエクスポート/インポートの一連の動作。

## ディレクトリ構成（実装済み範囲）

```
src/
├── middleware.ts               # /contacts, /api/contacts の認証保護
├── app/
│   ├── setup/page.tsx          # 初回管理者アカウント作成（ユーザー0件のときのみ）
│   ├── login/page.tsx          # ログイン
│   ├── contacts/
│   │   ├── page.tsx            # 一覧（検索・カード/テーブル切替・ページング・CSV）
│   │   ├── new/page.tsx        # 新規登録（画像アップロード+OCR対応）
│   │   └── [id]/
│   │       ├── page.tsx        # 詳細（名刺画像・履歴表示・追加）
│   │       └── edit/page.tsx   # 編集フォーム
│   └── api/
│       ├── auth/[...nextauth]/route.ts
│       ├── setup/route.ts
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
│   └── contacts/                # ContactForm, ContactList, CsvImportExport 等
├── lib/
│   ├── auth.ts                 # NextAuth設定（Credentials Provider）
│   ├── prisma.ts
│   ├── ocr/                    # tesseract.ts(OCR実行), extract.ts(項目抽出ヒューリスティック)
│   └── validation/contact.ts   # zodスキーマ（OCR結果もこの形式で受け渡す）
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

## 既知の課題

- **npm audit**: Next.js 14系の最新（14.2.35）でもNext.js自体の複数のCVEが
  `npm audit` で報告されます。修正には Next.js 16 系へのメジャーアップグレード
  （App Routerの破壊的変更を伴う）が必要なため、本パッケージでは未対応です。
  本番投入前に影響を確認の上、必要に応じてアップグレードを検討してください。
- チーム共有（複数ユーザーでの連絡先共有・権限管理）は `Role`（ADMIN/MEMBER）を
  定義済みですが、UI・API側の権限制御は未実装です。現状は全ログインユーザーが
  全連絡先を閲覧・編集できます。

## 次にやること（推奨の順番）

1. **メール連携（IMAP/SMTP）**: `MailAccount`/`EmailThread` は定義済み。
   管理画面からの接続情報登録UI、定期ポーリングによるメール取得・名刺との
   自動紐付けバッチを実装する。
2. **Slack Webhook通知**（任意機能）: フォロー漏れのリマインダーをアプリ内通知に加え、
   設定されていればSlack Webhookにも送る。
3. **チーム共有の権限制御**: `Role` に応じたAPIアクセス制御、担当者ごとの
   連絡先フィルタなど。
4. **リバースプロキシ・HTTPS手順書**: nginx + Let's Encrypt の具体的な設定例を追加する。
