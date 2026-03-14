# ── Stage 1: Build ─────────────────────────────────────────────────────────────
FROM node:20-alpine AS builder

# Install openssl for Prisma on Alpine/musl
RUN apk add --no-cache openssl

WORKDIR /app

# Install dependencies (layer cache)
COPY package.json package-lock.json* ./
RUN npm install

# Copy source & prisma schema
COPY tsconfig.json ./
COPY prisma ./prisma
COPY src ./src

# Generate Prisma client (targets alpine musl + openssl 3)
RUN npx prisma generate

# Compile TypeScript → dist/
RUN npm run build

# ── Stage 2: Production ─────────────────────────────────────────────────────────
FROM node:20-alpine AS production

# Install openssl for Prisma on Alpine/musl
RUN apk add --no-cache openssl

WORKDIR /app

ENV NODE_ENV=production

# Only production dependencies
COPY package.json package-lock.json* ./
RUN npm install --omit=dev

# Copy compiled output and prisma artifacts from builder
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules/.prisma ./node_modules/.prisma
COPY prisma ./prisma

EXPOSE 3000

# Run migrations then start server
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/server.js"]