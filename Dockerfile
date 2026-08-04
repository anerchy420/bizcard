FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx prisma generate
RUN npm run build
# OCR言語データをビルド時に取得し、イメージに焼き込む。
# これによりコンテナ実行時はネットワーク接続なしでOCRが完結する（閉域網対応）。
RUN npm run ocr:setup

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV OCR_LANG_PATH=/app/ocr-data
# Prismaのクエリエンジン(linux-musl-openssl-3.0.x)が実行時に参照する
# libssl.so.3 / libcrypto.so.3 を提供するため、opensslパッケージを導入する。
RUN apk add --no-cache openssl

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/ocr-data ./ocr-data
# tesseract.js-core は .wasm を実行時に動的ロードするため、Next.jsのstandalone出力の
# 依存トレースでは拾われない（.jsローダーのみコピーされ.wasm本体が欠落する）。
# ビルドを壊さず気づきにくい不具合のため、明示的に上書きコピーする。
COPY --from=builder /app/node_modules/tesseract.js-core ./node_modules/tesseract.js-core
COPY --from=builder /app/node_modules/tesseract.js ./node_modules/tesseract.js

EXPOSE 3000
CMD ["node", "server.js"]
