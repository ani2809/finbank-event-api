# FinBank Event API

A backend banking application built with **TypeScript, Node.js, Fastify, PostgreSQL, Apache Kafka, and Redis**.

The project demonstrates transactional banking operations, idempotent API requests, event-driven architecture, reliable event publishing with the Transactional Outbox Pattern, and duplicate-event protection on Kafka consumers.

## Key Features

- **Customer management** — register and list customers.
- **Account management** — create accounts and retrieve customer accounts.
- **Money transfers** — transfer funds between accounts using PostgreSQL transactions and row-level locking.
- **Deposits** — deposit funds with idempotency protection.
- **Transaction history** — retrieve account transaction history.
- **Redis caching** — cache customer data.
- **Kafka integration** — publish and consume banking transaction events.
- **Transactional Outbox Pattern** — persist business transactions and their corresponding events atomically.
- **Consumer deduplication** — prevent duplicate event processing using PostgreSQL.
- **Graceful shutdown** — shut down application services cleanly.
- **Automated tests** — test repositories, services, API routes, caching, and Kafka-related functionality.

## Technology Stack

| Component | Technology |
|---|---|
| Runtime | Node.js |
| Language | TypeScript |
| API framework | Fastify 5 |
| Database | PostgreSQL 17 |
| Event streaming | Apache Kafka 4.1.1 |
| Kafka client | KafkaJS |
| Caching | Redis 7 |
| Testing | Vitest |
| Containerization | Docker and Docker Compose |

## Architecture

```mermaid
flowchart TD
    Client[Client Application]
    API[Fastify API - TypeScript]
    Services[Business Services]
    DB[(PostgreSQL)]
    Outbox[Transactional Outbox]
    Publisher[Outbox Publisher]
    Kafka[Apache Kafka]
    Consumer[Kafka Consumer]
    Dedup[(Processed Events)]
    Redis[(Redis Cache)]

    Client --> API
    API --> Services
    Services --> DB
    Services --> Redis
    Services --> Outbox
    Outbox --> Publisher
    Publisher --> Kafka
    Kafka --> Consumer
    Consumer --> Dedup
```

### Banking transaction flow

1. The client submits a banking operation to the API.
2. The API validates the request and executes the business operation.
3. PostgreSQL commits the transaction and its corresponding outbox event in the same database transaction.
4. The outbox publisher retrieves pending events and publishes them to Kafka.
5. After successful publication, the outbox record is marked as `PUBLISHED`.
6. The Kafka consumer checks the event against the `processed_events` table to prevent duplicate processing.

## Transactional Outbox Pattern

Publishing directly to Kafka after committing a database transaction can create a reliability problem: the database operation may succeed while Kafka is unavailable.

This project uses the Transactional Outbox Pattern to address that problem.

The banking transaction and its event record are saved in the same PostgreSQL transaction.

**Example scenarios:**

- If the database transaction fails, neither the banking operation nor its outbox event is committed.
- If Kafka is unavailable after the database commit, the outbox event remains `PENDING`.
- The publisher retries pending events when Kafka becomes available.
- After successful publication, the event is marked `PUBLISHED`.

The publisher also tracks retry attempts and the last publishing error.

### Delivery guarantees and duplicate handling

The publishing flow provides **at-least-once delivery**, not exactly-once delivery.

For example, Kafka may accept an event successfully, but the application could crash before updating the outbox record. On restart, the publisher may send the same event again.

To handle this, the consumer uses a PostgreSQL `processed_events` table with a unique transaction ID.

This allows duplicate events to be identified and skipped.

## API Endpoints

Base URL: `http://localhost:3000`

### Customers

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/customers` | Register a customer |
| GET | `/api/v1/customers` | List customers |

### Accounts

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/accounts` | Create an account |
| GET | `/api/v1/customers/:customerId/accounts` | List accounts for a customer |

### Transactions

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/transfers` | Create a money transfer |
| GET | `/api/v1/accounts/:accountId/transactions` | Retrieve account transaction history |
| POST | `/api/v1/accounts/:accountId/deposit` | Deposit money into an account |

For deposit requests, provide an `Idempotency-Key` header to protect against duplicate submissions.

## Project Structure

```text
finbank-event-api/
├── database/
│   └── migrations/
├── src/
│   ├── __tests__/
│   ├── config/
│   │   ├── database.ts
│   │   ├── kafka.ts
│   │   └── redis.ts
│   ├── controllers/
│   │   ├── account.controller.ts
│   │   ├── customer.controller.ts
│   │   └── transaction.controller.ts
│   ├── repositories/
│   │   ├── account.repository.ts
│   │   ├── customer.repository.ts
│   │   └── transaction.repository.ts
│   ├── routes/
│   │   ├── account.routes.ts
│   │   ├── customer.routes.ts
│   │   └── transaction.routes.ts
│   ├── services/
│   │   ├── account.service.ts
│   │   ├── cache.service.ts
│   │   ├── customer.service.ts
│   │   ├── kafka-consumer.service.ts
│   │   ├── kafka-producer.service.ts
│   │   ├── outbox-publisher.service.ts
│   │   └── transaction.service.ts
│   ├── app.ts
│   └── server.ts
├── .env.example
├── docker-compose.yml
├── Dockerfile
├── package.json
└── tsconfig.json
```

## Getting Started

### Prerequisites

Install the following:

- Node.js
- npm
- Docker Desktop
- Git

### 1. Clone the repository

```bash
git clone https://github.com/ani2809/finbank-event-api.git

cd finbank-event-api
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create your local environment file:

```bash
cp .env.example .env
```

Update `.env` with your local PostgreSQL password.

Example:

```env
PORT=3000

DB_HOST=localhost
DB_PORT=5433
DB_NAME=finbank
DB_USER=finbank
DB_PASSWORD=your_local_password
```

Do not commit `.env` or expose database credentials.

### 4. Start infrastructure using Docker Compose

The Compose configuration starts:

- PostgreSQL
- Apache Kafka
- Redis
- FinBank API

The PostgreSQL volume is configured as an external Docker volume. If it does not already exist, create it before starting Compose:

```bash
docker volume create finbank_pgdata
```

Start the application:

```bash
docker compose up --build -d
```

Check container status:

```bash
docker compose ps
```

View application logs:

```bash
docker compose logs -f api
```

The API is available at:

```text
http://localhost:3000
```

### 5. Run locally without the API container

If you prefer to run the API directly through Node.js, start the infrastructure services first:

```bash
docker compose up -d postgres kafka redis
```

Then start the application:

```bash
npm run dev
```

When running locally, the API uses the host PostgreSQL port `5433`. Inside Docker Compose, it connects to PostgreSQL using the service hostname `postgres` and port `5432`.

## Kafka Configuration

Kafka runs in KRaft mode, without requiring a separate ZooKeeper service.

| Setting | Value |
|---|---|
| Kafka version | 4.1.1 |
| Internal broker | `kafka:29092` |
| External broker | `localhost:9092` |
| Default partitions | 3 |
| Consumer group | `finbank-transaction-consumers` |
| Transaction topic | `banking.transactions` |

The API uses the internal broker address when running inside Docker Compose.

## Redis Configuration

Redis is used for customer-data caching.

| Setting | Value |
|---|---|
| Image | `redis:7-alpine` |
| Host port | `6379` |
| Persistence | Append-only file enabled |

## Database

PostgreSQL stores banking data and event-processing records.

The project uses database transactions and row-level locking to protect concurrent banking operations.

Important tables include:

- `customers`
- `accounts`
- `transactions`
- `transaction_outbox`
- `processed_events`

The outbox stores events awaiting publication. The processed-events table supports consumer deduplication.

## Running Tests

Run the automated test suite:

```bash
npm test
```

Run tests in watch mode:

```bash
npm run test:watch
```

Build the TypeScript application:

```bash
npm run build
```

Start the compiled application:

```bash
npm start
```

The project test suite currently contains **70 passing tests across 9 test files**.

## Docker Commands

Start all services:

```bash
docker compose up -d
```

Rebuild and start:

```bash
docker compose up --build -d
```

View running services:

```bash
docker compose ps
```

View API logs:

```bash
docker compose logs -f api
```

Stop services without deleting persistent data:

```bash
docker compose down
```

**Important:** Avoid `docker compose down -v` when you want to preserve database, Kafka, and Redis data.

## Future Improvements

Potential areas for further development:

- Multi-instance outbox publishing using PostgreSQL row locking and `FOR UPDATE SKIP LOCKED`.
- Dead-letter topic and poison-message handling.
- Improved retry strategies with exponential backoff.
- Kafka consumer lag monitoring and alerting.
- Distributed tracing and centralized observability.
- OAuth 2.0 / OpenID Connect authentication and authorization.
- Kubernetes deployment and horizontal scaling.
- CI/CD pipeline enhancements.

## Author

**Anirudh Prasad**

GitHub: https://github.com/ani2809

---

*This project is a portfolio implementation demonstrating backend engineering, database transaction management, event-driven architecture, and distributed-systems reliability patterns.*