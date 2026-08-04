/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  images: {
    // 名刺画像はローカルストレージ配信のため最適化オフでOK
    unoptimized: true,
  },
  // tesseract.js はNode.jsのワーカースレッドをファイルパスから起動するため、
  // webpackにバンドルさせず素のrequireで解決させる必要がある。
  experimental: {
    serverComponentsExternalPackages: ["tesseract.js", "imapflow", "mailparser"],
    // メール定期同期スケジューラ（src/instrumentation.ts）をサーバー起動時に一度だけ実行する
    instrumentationHook: true,
  },
};

module.exports = nextConfig;
