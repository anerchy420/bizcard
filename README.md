# 名刺・連絡先管理ツール

## 現在の実装状況

- [x] 連絡先の登録・一覧・検索・詳細・編集・削除（手動入力）
- [x] タグ付け、次回アクション予定日
- [x] 連絡履歴（InteractionLog）の記録
- [ ] 名刺OCR（PaddleOCR）— 次フェーズ
- [ ] メール連携（IMAP/SMTP自動紐付け）— 次フェーズ
- [ ] 認証（NextAuth）— 未着手。現状は誰でもアクセスできる状態なので、
      本番投入前に必ずログイン機能を追加してください
- [ ] Slack Webhook通知 — 未着手

## ローカルでの動作確認手順

このサンドボックスでは Prisma のバイナリ配信元（`binaries.prisma.sh`）への
アクセスが制限されており、`prisma generate` を最後まで実行できませんでした。
お手元の開発環境（ネットワーク制限のないマシン）で以下を実行して、
最終確認をお願いします。

```bash
cd biz-card-manager
npm install

cp .env.example .env
# .env の DATABASE_URL 等をローカルのPostgreSQLに合わせて編集

npx prisma generate
npx prisma migrate dev --name init

npm run dev
# http://localhost:3000 で確認（/contacts にリダイレクトされます）
```

型チェックは `npx tsc --noEmit` で実施済みで、Prismaクライアント未生成に
起因するエラー以外は検出されていません。`prisma generate` 後に
再度 `npx tsc --noEmit` を実行し、エラーが0件になることを確認してください。

## Docker Composeでの起動（本番想定）

```bash
cp .env.example .env
# .env を編集

docker compose up -d --build
```

初回起動後、コンテナ内でマイグレーションを実行してください。

```bash
docker compose exec app npx prisma migrate deploy
```

## ディレクトリ構成（実装済み範囲）

```
src/
├── app/
│   ├── contacts/
│   │   ├── page.tsx           # 一覧（検索・カード/テーブル切替・ページング）
│   │   ├── new/page.tsx       # 新規登録フォーム
│   │   └── [id]/
│   │       ├── page.tsx       # 詳細（履歴表示・追加）
│   │       └── edit/page.tsx  # 編集フォーム
│   └── api/
│       └── contacts/
│           ├── route.ts               # GET(検索/一覧) / POST(新規作成)
│           └── [id]/
│               ├── route.ts           # GET / PATCH / DELETE
│               └── interactions/route.ts  # 連絡履歴の追加
├── components/contacts/
│   ├── ContactCard.tsx
│   ├── ContactTable.tsx
│   ├── ContactList.tsx        # 検索・表示切替の統括コンポーネント
│   ├── ContactForm.tsx        # 登録・編集共通フォーム
│   ├── DeleteContactButton.tsx
│   └── InteractionLogForm.tsx
├── lib/
│   ├── prisma.ts
│   └── validation/contact.ts  # zodスキーマ
└── types/contact.ts
```

## 次にやること（推奨の順番）

1. **NextAuth導入**（`/(auth)/login`, `/(auth)/setup` の実装）
   - 現状は誰でも `/contacts` にアクセスできてしまうため、最優先で対応推奨
2. **名刺画像アップロード + OCR連携**
   - `src/app/contacts/new/page.tsx` に画像アップロードUIを追加
   - `src/lib/ocr/` にPaddleOCR呼び出しクライアントを実装（別コンテナのFastAPI経由を想定）
   - OCR結果を `ContactForm` の初期値として流し込み、必ず人間の確認を挟む
3. **CSVエクスポート/インポート**（`/api/export`）
4. **Docker Compose に PaddleOCR用サービスを追加**
