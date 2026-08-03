/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  images: {
    // 名刺画像はローカルストレージ配信のため最適化オフでOK
    unoptimized: true,
  },
};

module.exports = nextConfig;
