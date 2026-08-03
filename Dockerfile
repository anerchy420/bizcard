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

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder /app/ocr-data ./ocr-data

EXPOSE 3000
CMD ["node", "server.js"]
