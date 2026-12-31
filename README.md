# Godown Management API

**The backend for a wholesale warehouse: what is in stock, what expires first, and who owes money.**

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square) ![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square) ![Express](https://img.shields.io/badge/Express-000000?style=flat-square) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square) ![Prisma](https://img.shields.io/badge/Prisma-2D3748?style=flat-square)

## How stock moves

```mermaid
flowchart LR
    S([Supplier]) -->|inward| B[(Batches<br/>with expiry dates)]
    B --> F{"Earliest expiry<br/>goes first"}
    F -->|dispatch| W([Wholesale buyer])
    F -->|transfer| H([Own shop])
    B -->|expired| L[Loss report]
    W --> P[Payments and<br/>outstanding dues]
```

**Example:** a buyer wants 50 cartons. The API takes 30 from the batch expiring in June and 20 from the one expiring in August, and refuses the order if there is not enough.

## What it answers

| Question | Endpoint |
|---|---|
| What do I have, and where? | `GET /api/inventory/stock` |
| What is about to expire? | `GET /api/expiry/alerts` |
| How much does this buyer owe? | `GET /api/buyer/:id/outstanding` |
| What sells fast, and what sits? | `GET /api/analytics/fast-slow-moving` |
| What did I earn this month? | `GET /api/analytics/monthly-profit` |

## Run it

```bash
npm install
cp .env.example .env      # add your database URL and a JWT secret
npm run db:push && npm run db:seed
npm run dev               # http://localhost:3001/health
```
