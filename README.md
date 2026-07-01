# Menu & Order Service

A small F&B ordering backend for a single merchant. It handles menu management and order
placement, and publishes an event on each new order that a separate worker logs (standing
in for a kitchen display or notification).

## Tech stack

- Node.js + TypeScript (run with `tsx`)
- Express 5
- PostgreSQL with raw SQL via `pg`
- RabbitMQ for the order event
- zod for validation, pino for logging
- Docker Compose

## Run

```bash
docker compose up --build
```

Starts Postgres, RabbitMQ, the API (`http://localhost:3000`), and the worker, and runs the
migration + seed first. RabbitMQ UI is at `http://localhost:15672` (guest/guest). To watch
the worker:

```bash
docker compose logs -f worker
```

### Without Docker

```bash
pnpm install
docker compose up -d postgres rabbitmq
cp .env.example .env
pnpm db:migrate && pnpm db:seed
pnpm dev:api      # terminal 1
pnpm dev:worker   # terminal 2
```

## Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/menu` | Active menu with items and availability |
| `GET` | `/menu/items/:id` | Single item |
| `PATCH` | `/menu/items/:id` | Toggle availability |
| `POST` | `/orders` | Place an order (validates items, computes total) |
| `GET` | `/orders/:id` | Order details and status |
| `PATCH` | `/orders/:id/status` | Advance status (`received` -> `preparing` -> `ready` -> `completed`) |

## Design questions

**1. A non-obvious API decision.**
When an ordered item exists but is out of stock, I return 422, not 400 or 409. The request
is valid and the item is real, so it isn't a bad request or a missing resource. 422 is the
right code here; the order made sense, the item just can't be fulfilled right now. Missing
items still return 404, and the response lists which items caused the failure.

**2. Breaking a `GET /menu` shape a mobile client already uses.**
Version the endpoint and run both shapes for a while. Keep the old one at `/v1/menu`, add
the new shape at `/v2/menu`, and give v1 a deprecation window before removing it.

**3. What I'd do with another two hours.**
Add a test suite. I'd unit-test the pure logic (order pricing and the status transition
rules), then add integration tests that hit the endpoints against a real Postgres and assert
the main paths: 201 with the right total, 422 for an out-of-stock item, and 409 for an
illegal status change.

**4. The biggest gap before shipping to real users.**
Reliable event delivery. The order commits and then the event is published, so if RabbitMQ
is down the order saves but the kitchen never sees it. I'd fix it with a transactional
outbox: write the event in the same transaction as the order, then relay it separately with
retries.
