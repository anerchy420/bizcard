# HTTPS化セットアップ手順（nginx + Let's Encrypt）

本アプリ自体はHTTPSを直接扱いません。自社ドメインで公開する場合は、サーバー上で
nginxをリバースプロキシとして立て、Let's Encryptの無料証明書でHTTPS終端させる構成を
推奨します。この手順書はUbuntu/Debian系サーバーを想定しています。

## 前提条件

- 独自ドメイン（例: `bizcard.example.com`）を取得済みで、DNSのAレコードが
  このサーバーのグローバルIPアドレスを指すよう設定済みであること
- サーバーの80番・443番ポートが外部からアクセス可能であること（クラウドの
  セキュリティグループ／ファイアウォールで許可）
- `docker compose up -d --build` でアプリが起動しており、`http://localhost:3000`
  で動作確認済みであること（[README](../README.md)参照）

## 1. nginx・certbotのインストール

```bash
sudo apt update
sudo apt install -y nginx certbot python3-certbot-nginx
```

## 2. アプリのポート公開範囲を絞る

nginx経由のアクセスのみを許可し、3000番ポートへの直接アクセスは塞ぎます。
`docker-compose.yml`の`app`サービスのポート指定を編集してください。

```diff
   app:
     build: .
     restart: unless-stopped
     env_file: .env
     ports:
-      - "3000:3000"
+      - "127.0.0.1:3000:3000"
```

変更後、反映します。

```bash
docker compose up -d
```

## 3. nginxの設定

`/etc/nginx/sites-available/bizcard` を作成します（ドメイン名は環境に合わせて変更）。

```nginx
server {
    listen 80;
    server_name bizcard.example.com;

    # 名刺画像アップロード等、大きめのファイルにも対応
    client_max_body_size 20m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

有効化して再読み込みします。

```bash
sudo ln -s /etc/nginx/sites-available/bizcard /etc/nginx/sites-enabled/bizcard
sudo nginx -t
sudo systemctl reload nginx
```

この時点で `http://bizcard.example.com` からアプリにアクセスできることを確認してください。

## 4. Let's EncryptでHTTPS化

```bash
sudo certbot --nginx -d bizcard.example.com
```

対話式でメールアドレス入力・利用規約同意を求められます。完了すると、
`listen 443 ssl;` を含む設定へnginxの設定ファイルが自動的に書き換えられ、
HTTP(80番)へのアクセスもHTTPSへ自動リダイレクトされるようになります。

証明書は90日で失効しますが、certbotインストール時に自動更新用の
systemdタイマー（`certbot.timer`）が有効化されているため、通常は追加の作業は
不要です。念のため以下で更新テストができます。

```bash
sudo certbot renew --dry-run
```

## 5. アプリ側の設定を更新

`.env`の`NEXTAUTH_URL`をHTTPSの実URLに変更し、アプリを再起動してください。

```bash
# .env
NEXTAUTH_URL=https://bizcard.example.com
```

```bash
docker compose up -d
```

## 6. 動作確認

- `https://bizcard.example.com/setup`（または`/login`）にアクセスし、
  証明書の警告が出ずに表示されることを確認する
- `http://bizcard.example.com`（HTTP）でアクセスした際に自動的に
  `https://`へリダイレクトされることを確認する
- ログイン・名刺画像アップロード・CSVエクスポート等、主要機能がHTTPS配下でも
  問題なく動作することを確認する

## 補足: Docker Composeにnginxを含めたい場合

小規模構成であれば上記のホストnginxで十分ですが、Docker Compose一式に
まとめたい場合は`nginx`公式イメージ + `certbot`イメージを追加サービスとして
`docker-compose.yml`に加える構成も可能です（webroot方式での証明書取得が必要に
なるなど、多少構成が複雑になります）。将来的なテンプレート提供を検討しています。
