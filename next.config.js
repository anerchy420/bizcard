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
    serverComponentsExternalPackages: ["tesseract.js"],
  },
};

module.exports = nextConfig;
