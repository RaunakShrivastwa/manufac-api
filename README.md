# Manufac Products API

REST API to manage Products — built with **Node.js + TypeScript + Express + Prisma + PostgreSQL**.  
Validates inputs with **Zod**, computes `final_price` via a flaky pricing service wrapped with **p-retry** (exponential backoff + jitter), and runs with a single **Docker Compose** command.

---

## How to Run

> **Requirements**: Docker + Docker Compose installed. Nothing else needed locally.

```bash
# 1. Clone / unzip the project
cd manufac-api

# 2. Start everything (builds image, starts Postgres, runs migrations, starts API)
docker compose up --build
```

The API will be available at **http://localhost:3000**.

To stop:
```bash
docker compose down
```

To stop and wipe the database volume:
```bash
docker compose down -v
```

---

## Folder Structure

```
src/
  server.ts              ← main entry point (Express app + listen)
  config/
    index.ts             ← environment config & pricing constants
    db.ts                ← Prisma client singleton
    validation.ts        ← Zod schemas
    pricing.ts           ← flaky pricing service + p-retry logic
  router/
    product.router.ts    ← Express Router (mounts all product routes)
  controller/
    product.controller.ts← CRUD handlers (create, get, list, update, delete)
prisma/
  schema.prisma          ← Prisma data model
Dockerfile
docker-compose.yml
```

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | /products | Create product (returns final_price) |
| GET | /products/:id | Get one product (returns final_price) |
| GET | /products?limit=&offset=&q= | List products (no final_price) |
| PATCH | /products/:id | Update product (returns final_price) |
| DELETE | /products/:id | Delete product (204) |

---

## Curl Examples

### Create a product
```bash
curl -s -X POST http://localhost:3000/products \
  -H "Content-Type: application/json" \
  -d '{
    "sku": "WIDGET-001",
    "name": "Blue Widget",
    "baseCost": 100.00,
    "currency": "USD",
    "tags": ["widget", "blue"]
  }' | jq
```

### Get a single product
```bash
curl -s http://localhost:3000/products/<id> | jq
```

### List products (with optional search & pagination)
```bash
# All products (default limit=20, offset=0)
curl -s "http://localhost:3000/products" | jq

# Search + pagination
curl -s "http://localhost:3000/products?q=widget&limit=5&offset=0" | jq
```

### Update a product
```bash
curl -s -X PATCH http://localhost:3000/products/<id> \
  -H "Content-Type: application/json" \
  -d '{"name": "Green Widget", "baseCost": 120.00}' | jq
```

### Delete a product
```bash
curl -s -X DELETE http://localhost:3000/products/<id> -w "%{http_code}"
# Expected: 204
```

### Health check
```bash
curl -s http://localhost:3000/health
```

---

## How the Pricing / Failure Simulation Works

1. On every `POST`, `GET /:id`, and `PATCH` call, the API fetches a random integer (0–100) from **randomnumberapi.com**.
2. **If `number < 40`** → treat as a flaky failure (simulates a 429 / 5xx scenario). The request is retried.
3. **If `number >= 40`** → success. `markup = 1.1`, `taxRate = 0.2`.
4. A small proportional delay (up to 150ms) is added to simulate latency.
5. `final_price = baseCost × 1.1 × (1 + 0.2)`

### Retry behaviour (p-retry)
- **Max 5 total attempts** (1 initial + 4 retries)
- **Exponential backoff**: 200ms → 400ms → 800ms → 1600ms (capped at 2000ms)
- **Jitter**: randomize option adds variance so retries aren't in sync
- **Timeout**: if the external call takes > 1.5s, it's treated as a failure and retried
- **Non-retryable**: 4xx errors from the external API are not retried
- **After all retries exhausted** → `502 { "error": "pricing_unavailable" }`

---

## HTTP Status Codes

| Situation | Status |
|-----------|--------|
| Created | 201 |
| OK | 200 |
| No content (delete) | 204 |
| Validation failed | 400 |
| Not found | 404 |
| Duplicate SKU | 409 |
| Pricing unavailable | 502 |

---

## Trade-offs / Notes

- `final_price` is computed on every read (not cached) — acceptable for this scale; for production, consider caching per pricing call or storing with a TTL.
- The flaky pricing service uses randomnumberapi.com which requires outbound internet from the container. If the network is restricted, the pricing call will time out and eventually return 502.
- No auth layer added (not required by the spec).
- `p-retry` v5 is ESM-only; the package.json uses it with `"type": "commonjs"` via dynamic import workaround — this is why it's imported directly (p-retry 5.x ships CJS-compatible types via ts interop).
