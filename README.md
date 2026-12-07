
# FinBank Event API

A backend banking application built with **Node.js, TypeScript, Fastify, PostgreSQL, Apache Kafka, and Redis**.

The project demonstrates core backend engineering concepts used in financial systems, including transactional consistency, concurrency control, idempotent operations, asynchronous event processing, caching, and containerized deployment.

## Architecture

```text
                  ┌──────────────────────┐
                  │      API Client      │
                  └──────────┬───────────┘
                             │
                             ▼
                  ┌──────────────────────┐
                  │    Fastify REST API  │
                  │    Node.js + TS      │
                  └──────────┬───────────┘
                             │
              ┌──────────────┼──────────────┐
              │              │              │
              ▼              ▼              ▼
        ┌──────────┐  ┌────────────┐  ┌────────────┐
        │PostgreSQL│  │   Redis    │  │   Kafka    │
        │          │  │   Cache    │  │ Event Bus  │
        └──────────┘  └────────────┘  └─────┬──────┘
                                            │
                                            ▼
                                   ┌────────────────┐
                                   │ Kafka Consumer │
                                   │ Event Handling │
                                   └────────────────┘
```

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | Runtime |
| TypeScript | Type-safe application development |
| Fastify | REST API framework |
| PostgreSQL | Persistent relational data storage |
| Apache Kafka | Asynchronous event streaming |
| Redis | API response caching |
| Docker | Containerization |
| Docker Compose | Local multi-container orchestration |
| Jest | Automated testing |

## Key Features

### 1. Customer and Account Management
- Create and retrieve customers.
- Create bank accounts.
- Retrieve accounts belonging to a customer.
- Support checking and savings accounts.

### 2. Banking Transactions
- Deposit funds into accounts.
- Transfer funds between accounts.
- Retrieve account transaction history.
- Maintain transaction status and transaction types.

### 3. Transactional Consistency
Banking operations use PostgreSQL transactions to maintain data consistency.

Key implementation concepts:
- Explicit `BEGIN`, `COMMIT`, and `ROLLBACK`.
- Row-level locking using `SELECT FOR UPDATE`.
- Atomic balance updates and transaction records.
- Protection against concurrent account updates.
- Idempotency to prevent duplicate transaction processing.

### 4. Event-Driven Architecture
Apache Kafka is used to publish banking transaction events.

- Kafka topic: `banking.transactions`
- Three partitions.
- Transaction identifiers used as message keys.
- Kafka producer and consumer integration.
- Consumer group: `finbank-transaction-consumers`.

This demonstrates asynchronous communication and event-driven backend design.

### 5. Redis Caching
Redis is integrated to improve read performance.

- Customer list caching.
- Cache expiration using TTL.
- Cache invalidation when customer data changes.
- Fallback to PostgreSQL when cache data is unavailable.

### 6. Automated Testing
Automated tests cover core application functionality, including:
- Customer services.
- Banking operations.
- Transaction processing.
- Cache behavior.
- Error handling and validation.

## Project Structure

```text
finbank-event-api/
│
├── src/
│   ├── config/
│   │   ├── database.ts
│   │   ├── kafka.ts
│   │   └── redis.ts
│   │
│   ├── controllers/
│   ├── routes/
│   ├── services/
│   │   └── cache.service.ts
│   │
│   ├── consumers/
│   ├── producers/
│   ├── __tests__/
│   │
│   └── server.ts
│
├── docker-compose.yml
├── Dockerfile
├── .dockerignore
├── .env.example
├── package.json
├── tsconfig.json
└── README.md
```

*The directory listing above highlights the main components; individual files may vary as the project evolves.*

## Getting Started

### Prerequisites

Install:
- Docker Desktop
- Git

Docker Compose is included with Docker Desktop.

### 1. Clone the repository

```bash
git clone https://github.com/ani2809/finbank-event-api.git

cd finbank-event-api
```

### 2. Configure environment variables

Create your local environment file:

```bash
cp .env.example .env
```

Update `.env` with your local configuration.

Example:

```env
PORT=3000

DB_HOST=localhost
DB_PORT=5433
DB_NAME=finbank
DB_USER=finbank
DB_PASSWORD=your_local_password

REDIS_URL=redis://localhost:6379
KAFKA_BROKERS=localhost:9092
```

### 3. Start the application

Build and start all services:

```bash
docker compose up -d --build
```

This starts:
- FinBank API
- PostgreSQL
- Redis
- Apache Kafka

Check container status:

```bash
docker compose ps
```

View application logs:

```bash
docker compose logs -f api
```

### 4. Verify the API

Health and API endpoints can be tested using curl or an API client.

For example:

```bash
curl http://localhost:3000/api/v1/customers
```

## API Endpoints

Base URL:

```text
http://localhost:3000/api/v1
```

| Method | Endpoint | Description |
|---|---|---|
| POST | `/customers` | Create a customer |
| GET | `/customers` | Retrieve customers |
| POST | `/accounts` | Create a bank account |
| GET | `/customers/:customerId/accounts` | Retrieve customer accounts |
| POST | `/accounts/:accountId/deposit` | Deposit funds |
| POST | `/transfers` | Transfer funds |
| GET | `/accounts/:accountId/transactions` | Retrieve transaction history |

### Example: Create a Customer

```bash
curl -X POST http://localhost:3000/api/v1/customers \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Alice Brown",
    "email": "alice@example.com"
  }'
```

### Example: Retrieve Customers

```bash
curl http://localhost:3000/api/v1/customers
```

### Example: Retrieve Account Transactions

```bash
curl http://localhost:3000/api/v1/accounts/ACCOUNT_ID/transactions
```

*Replace `ACCOUNT_ID` with an actual account UUID.*

## Running Tests

Install dependencies:

```bash
npm install
```

Run the automated test suite:

```bash
npm test
```

Build the TypeScript application:

```bash
npm run build
```

## Docker Compose Services

| Service | Container | Port |
|---|---|---|
| API | finbank-api | 3000 |
| PostgreSQL | finbank-postgres | 5433 |
| Kafka | finbank-kafka | 9092 |
| Redis | finbank-redis | 6379 |

The application containers communicate through the Docker Compose network using service names.

Persistent Docker volumes are used for database, Kafka, and Redis data.

Stop the services:

```bash
docker compose down
```

This stops and removes containers but preserves named volumes.

**Important:** Avoid `docker compose down -v` if you want to retain your local database, Kafka, and Redis data.

## Engineering Concepts Demonstrated

This project focuses on practical backend engineering principles:

- REST API design and service-layer separation.
- TypeScript and asynchronous programming.
- Relational database modeling.
- ACID transactions and rollback handling.
- Pessimistic locking and concurrency control.
- Idempotent transaction processing.
- Event-driven architecture with Kafka.
- Kafka producers, consumers, partitions, and consumer groups.
- Redis caching and invalidation.
- Automated testing.
- Docker containerization and service orchestration.

## Future Enhancements

Potential future improvements:
- Cloud deployment.
- Authentication and authorization.
- Transactional outbox pattern.
- Enhanced observability and monitoring.

## Author

**FinBank Event API**  
A backend engineering portfolio project demonstrating transactional banking workflows and event-driven system design.
