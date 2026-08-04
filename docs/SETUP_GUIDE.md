# セットアップ手順書（購入〜本番稼働まで）

購入者がゼロから自社サーバーにデプロイし、実際に使い始めるまでの手順を
順番にまとめたものです。技術者でなくても、コマンドをそのままコピー&ペースト
すれば進められる想定で書いています。

対象読者: Linuxサーバー（Ubuntu等）にSSHでログインでき、`sudo`が使える方。

---

## 全体の流れ

1. サーバーを用意する
2. Docker / Docker Composeをインストールする
3. ソースコードをサーバーに配置する
4. `.env`を設定する
5. 起動する（`docker compose up`）
6. データベースを初期化する
7. ブラウザで初期管理者アカウントを作成する
8. （任意）独自ドメイン・HTTPS化する
9. （任意）メール連携・Slack通知・チームメンバーを設定する
10. バックアップ運用を決める

---

## 1. サーバーを用意する

- OS: Ubuntu 22.04 / 24.04 LTS を推奨（他のLinuxディストリビューションでも
  Dockerが動けば基本的に問題ありません）
- 目安スペック: CPU 2コア以上、メモリ4GB以上（名刺OCR処理のため）、
  ディスク20GB以上
- 自宅サーバー、VPS（さくらのVPS、ConoHa等）、クラウドの仮想マシン
  （AWS EC2、GCP Compute Engine等）いずれでも構いません
- 独自ドメインで公開する場合は、ドメインのDNS Aレコードをこのサーバーの
  グローバルIPに向けておいてください（手順8で使用）

## 2. Docker / Docker Composeをインストールする

サーバーにSSHでログインし、以下を実行します（Ubuntuの場合）。

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
```

一度ログアウトし、再度SSHでログインしてください（`docker`コマンドを
`sudo`なしで使えるようにするためです）。

```bash
docker --version
docker compose version
```

バージョンが表示されればインストール成功です。

## 3. ソースコードをサーバーに配置する

購入時に受け取ったソースコード一式（zip等）をサーバーへ転送し、展開します。

```bash
# 例: ローカルPCからサーバーへ転送する場合
scp biz-card-manager.zip your-user@your-server:~/

# サーバー側で展開
unzip biz-card-manager.zip
cd biz-card-manager
```

Gitリポジトリとして受け取った場合は `git clone` してください。

## 4. `.env`を設定する

```bash
cp .env.example .env
nano .env   # またはお好みのエディタで編集
```

最低限、以下の項目は**必ず**変更してください。

| 変数名 | 説明 | 設定例 |
|---|---|---|
| `DB_PASSWORD` | PostgreSQLのパスワード | ランダムな文字列に変更 |
| `DATABASE_URL` | 上記`DB_PASSWORD`と一致させる | `postgresql://bizcard:<変更後のパスワード>@db:5432/bizcard?schema=public` |
| `NEXTAUTH_URL` | 実際に公開するURL | `https://bizcard.example.com`（HTTPS化前は`http://サーバーのIP:3000`で仮設定してもよい） |
| `NEXTAUTH_SECRET` | セッション暗号化用の鍵 | `openssl rand -base64 32` の実行結果を貼り付け |
| `MAIL_CREDENTIAL_ENC_KEY` | メールパスワード暗号化用の鍵 | `openssl rand -base64 32` の実行結果を貼り付け（メール連携を使わない場合も設定しておく） |

鍵の生成コマンド例:

```bash
openssl rand -base64 32
```

OCR・メール自動同期・Slack通知に関する項目（`OCR_*`、`MAIL_*`、
`SLACK_WEBHOOK_URL`）は、まずは既定値のままで問題ありません。
メール連携・Slack通知は後述の手順9でアプリ画面から設定します。

## 5. 起動する

```bash
docker compose up -d --build
```

初回はDockerイメージのビルドに数分かかります（Node.jsパッケージのインストール、
アプリのビルド、OCR言語データのダウンロードを含むため）。

```bash
docker compose ps
```

`app`と`db`の2つのコンテナが`running`になっていれば起動成功です。

```bash
docker compose logs -f app
```

ログに `✓ Ready in ...ms` と表示されたらアプリの起動完了です（`Ctrl+C`でログ表示を終了）。

## 6. データベースを初期化する

```bash
docker compose exec app npx prisma migrate deploy
```

「No pending migrations」または成功メッセージが表示されれば完了です。

## 7. ブラウザで初期管理者アカウントを作成する

ブラウザで `http://サーバーのIPアドレス:3000` にアクセスします
（ファイアウォールで3000番ポートを開けておく必要があります。HTTPS化を
先に済ませたい場合は手順8を先に行い、`https://ドメイン名/` でアクセスしてください）。

まだユーザーが1人も存在しないため、自動的に `/setup` 画面が表示されます。

1. お名前・メールアドレス・パスワード（8文字以上）を入力し「管理者アカウントを作成」
2. 作成後、自動的にログインされ `/dashboard` に移動します
3. 以後のログインは `/login` から行います

これで基本的なセットアップは完了です。**ここまでで名刺の登録・検索・管理機能は
すべて使える状態**になっています。

## 8. （任意・推奨）独自ドメイン・HTTPS化する

社内外からアクセスする本番運用では、HTTPS化を強く推奨します。
詳しい手順は [HTTPS_SETUP.md](HTTPS_SETUP.md) を参照してください（nginx +
Let's Encryptでの設定例を掲載しています）。概要は以下の通りです。

1. `docker-compose.yml`の`app`のポート公開を`127.0.0.1:3000:3000`に変更し、
   直接の外部アクセスを塞ぐ
2. nginxをリバースプロキシとして立て、`certbot`でLet's Encrypt証明書を取得
3. `.env`の`NEXTAUTH_URL`を`https://`のドメインURLに更新し、
   `docker compose up -d`で再起動

## 9. （任意）メール連携・Slack通知・チームメンバーを設定する

いずれもログイン後、画面上部のメニューから設定できます。

### メール連携
1. 「メール連携」→ IMAPのホスト・ポート・ユーザー名・パスワードを入力して保存
   （Gmail等クラウドメールに限らず、社内メールサーバーでも設定可能。IMAP対応が必要）
2. 「今すぐ同期する」を押すと、名刺に登録済みのメールアドレスとやり取りした
   メールが自動的に連絡先へ紐付きます
3. 以後は`.env`の`MAIL_SYNC_INTERVAL_MINUTES`（既定15分）ごとに自動同期されます

### Slack通知（任意）
1. Slack側で「Incoming Webhook」を作成し、Webhook URLを取得
2. `.env`に`SLACK_WEBHOOK_URL=取得したURL`を追記
3. `docker compose up -d`で再起動

未設定でも、アプリ内の「フォロー漏れのみ」フィルタで同じ情報を確認できます。

### チームメンバーの追加
1. 管理者アカウントでログイン →「メンバー管理」
2. 「メンバーを追加」からメールアドレス・初期パスワード・権限（ADMIN/MEMBER）を
   入力して追加
3. 追加されたメンバーは、初期パスワードで`/login`からログインできます
   （初回ログイン後にパスワードを変更する機能は現状ありません。共有前に
   本人へ個別のパスワードへ変更するよう案内するか、メンバー管理画面から
   管理者が改めてパスワードを再設定してください）

## 10. バックアップ運用を決める

名刺画像・メール内容などの重要データを扱うため、定期バックアップを
必ず設定してください。

### データベースのバックアップ

```bash
docker compose exec db pg_dump -U bizcard bizcard > backup_$(date +%Y%m%d).sql
```

上記をcron等で定期実行し、バックアップファイルを別サーバー・別ストレージへ
保管することを推奨します。

### 名刺画像のバックアップ

名刺画像は`uploads`という名前のDocker Volumeに保存されています。

```bash
docker run --rm -v biz-card-manager_uploads:/data -v $(pwd):/backup \
  ubuntu tar czf /backup/uploads_$(date +%Y%m%d).tar.gz -C /data .
```

（Volume名は`docker volume ls`で実際の名前をご確認ください。プロジェクト
ディレクトリ名によって接頭辞が変わります）

### 復元

```bash
cat backup_YYYYMMDD.sql | docker compose exec -T db psql -U bizcard bizcard
```

---

## 動作確認チェックリスト

セットアップ後、以下を一通り確認することを推奨します。

- [ ] `/setup`で管理者アカウントを作成できる
- [ ] ログイン・ログアウトができる
- [ ] 連絡先を手動登録できる
- [ ] 名刺画像をアップロードするとOCRで自動入力される
- [ ] 連絡先の検索・カード/テーブル表示切替ができる
- [ ] CSVエクスポート・インポートができる
- [ ] （HTTPS化した場合）`https://`でアクセスでき、証明書の警告が出ない
- [ ] （メール連携を使う場合）同期が成功し、連絡先にメール履歴が表示される
- [ ] （チーム利用の場合）メンバーを追加でき、そのメンバーでログインできる

## トラブルシューティング

| 症状 | 確認事項 |
|---|---|
| `docker compose up`でエラーになる | `docker compose logs app` でエラー内容を確認。`.env`の記述ミス（引用符の閉じ忘れ等）が多い原因です |
| ブラウザでアクセスできない | サーバーのファイアウォール／クラウドのセキュリティグループで該当ポート（3000番、またはHTTPS化後は443番）が開いているか確認 |
| ログイン画面が出ず`/setup`に戻り続ける | データベースが初期化されていない可能性。手順6の`prisma migrate deploy`を再実行 |
| OCRが失敗する | `docker compose logs app` でエラーを確認。イメージのビルドが正常に完了しているか（`docker compose up -d --build`をやり直す）を確認 |
| メール同期でエラーになる | IMAPホスト・ポート・認証情報を再確認。自己署名証明書のサーバーの場合は`.env`の`MAIL_TLS_REJECT_UNAUTHORIZED=false`を試す |
| パスワードを忘れた | 現状、パスワードリセット機能はありません。管理者が「メンバー管理」画面から該当ユーザーのパスワードを再設定してください（自分が管理者アカウントのパスワードを忘れた場合は、`docker compose exec db psql -U bizcard bizcard` でDBに直接接続し、`bcryptjs`で生成したハッシュ値を`User`テーブルの`passwordHash`列に手動で反映する必要があります） |

## アップデート手順（新しいバージョンを受け取った場合）

```bash
# 既存データをバックアップ（上記「10. バックアップ運用」参照）
cd biz-card-manager
# 新しいソースコードで上書き（.envは上書きしないよう注意）
docker compose down
docker compose up -d --build
docker compose exec app npx prisma migrate deploy
```
