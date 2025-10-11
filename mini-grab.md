# MiniGrab — ROADMAP (L1 → L6)

> **Goal:** Grow a small, working “mini ride‑hailing” system into a production‑style, team‑ready, service‑oriented platform. Every level adds a *clear learning target*, *scope*, and *scaling moves* so you level up as a backend engineer while the product scales.

---

## How to use this roadmap

* Work **top → bottom**. Each level is a shippable slice.
* Keep **Guardrails** and **KPIs** from day one (below). Don’t skip them.
* Tag releases: `v1-tiny`, `v2-small`, …, `v6-microservices`.
* Each level contains: **Level Target**, **Major Features**, **Data Model**, **Key APIs**, **Infra**, **Tests & Observability**, **Exit Criteria**, and **Stretch**.

---

## Guardrails (apply at every level)

* **Idempotency** on all create/side-effect commands.
* **Outbox** for side effects that must not be lost.
* **Correlation IDs** on HTTP + events + logs + traces.
* **Feature flags** for risky changes and gradual rollouts.
* **Data migration playbook:** expand → backfill → switch → contract.

## KPIs to track (add panels as you go)

* **Dispatch:** p50/p95 assign time, assignment success %, driver acceptance %.
* **Trips:** cancellation rate by reason, pickup ETA error.
* **Billing:** auth/capture success %, duplicate charge rate (\~0).
* **Reliability:** error rate, DLQ depth, consumer retry rate, uptime per service.

---

# Level 1 — Tiny (weekend MVP)

**Theme:** Prove the core ride loop in one city using in‑memory.

### Level Target (skills)

* Be comfortable with **NestJS scaffolding**, controllers/services, and basic DI.
* Understand a **state machine** for rides and keep transitions explicit.
* Build a single **happy‑path e2e** and basic request logging.

### Major Features

* Rider requests a ride; driver toggles online; driver accepts; ride completes/cancels.
* Flat fare; **no payments**.
* Simple auth placeholder via **header token** (`x-dev-user-id`).

### Data Model (start tiny)

```
Ride(
  id, riderId, driverId?,
  pickupLat, pickupLng, dropoffLat, dropoffLng,
  status: REQUESTED|ASSIGNED|PICKUP|DROPOFF|COMPLETED|CANCELED,
  price, createdAt, updatedAt
)
Driver(id, name, isOnline, lastLat, lastLng, updatedAt)
Rider(id, name)
```

### Key APIs

* `POST /rides` (rider creates)
* `POST /drivers/:id/online` and `/offline`
* `POST /rides/:id/accept` (driver)
* `POST /rides/:id/complete` / `POST /rides/:id/cancel`
* `GET /health`

**API contract notes**

* Validate ride status transitions (e.g., only `REQUESTED → ASSIGNED → PICKUP → DROPOFF → COMPLETED`).
* On `accept`, ensure driver is online and ride is in `REQUESTED`.

### Infra

* **Nest** monolith (Node 20).
* Local only: `npm run start:dev`.
* SQLite or in‑memory repo; repository interfaces to ease L2 swap.

### Tests & Observability

* 1 e2e: request → accept → complete (happy path).
* Pino logger (or Nest default) with correlation ID middleware stub.

---

# Level 2 — Small (feature‑first, real DB, containers)

**Theme:** Make it reproducible & persistent.

🎯 Learning Targets

Own Postgres + migrations (no more in-memory only).
Proper JWT auth (access + refresh tokens).
Add Redis basics.
Implement nearest-driver assignment with retries.
Build idempotency key storage in Redis/DB.
Containerize with Docker Compose and run in CI.

### Major Features

* Postgres + migrations (Prisma or TypeORM) + seed script.
* Nearest‑driver assignment (using last known location); retry on conflict.
* JWT auth for riders/drivers.
* Idempotency key for `POST /rides`.

### Data Model Changes

```
+ DriverLocation(driverId PK/FK, lat, lng, updatedAt)
Ride: + requestedAt, + assignedAt, + completedAt
+ User(id, role: RIDER|DRIVER, phone, passwordHash, createdAt)
```

### Key APIs

* `POST /auth/register` (rider/driver), `POST /auth/login`, `POST /auth/refresh`
* `POST /drivers/:id/location` (throttle \~1/sec) → updates DriverLocation
* `POST /rides` with `Idempotency-Key` header
* `GET /rides/:id`

**Idempotency semantics**

* Key scope: `{riderId}:{endpoint}:{naturalKey}` (e.g., pickup/dropoff rounded + createdAtsec).
* Store `(key → requestHash, response, status, ttl)`. On conflict with different payload → `409`.

### Infra

* Docker Compose: **api + postgres + redis**.
* `.dockerignore`, `docker/Dockerfile.dev`, `scripts/seed.ts`.

### Tests & Observability

* e2e: auth; idempotent ride creation; assignment timeout → ride stays `REQUESTED`.
* Basic metrics stub: `http_requests_total`, `ride_created_total`, `assignment_attempts_total`.

### Exit Criteria

* `docker compose up` boots full stack; CI runs lint + unit + e2e.

### Stretch

* Exponential backoff on assignment; naive circuit breaker for Redis/DB outages.

---

# Level 3 — Medium (production‑ready monolith)

**Theme:** Real money, real operations.

### Level Target (skills)

* Add **payments** safely: intents, capture, refunds.
* Add document and real docs
* Implement **outbox pattern** + background worker.
* Add **structured logs, metrics, traces**; understand p95s and SLOs.
* Add Prometheus + Grafana for monitoring and observability
* Model **pricing** & **coupons**; handle failure modes end‑to‑end.

### Major Features

* Payments: intent at request, capture at complete, cancel on fail.
* **Pricing service (in‑process):** base + per‑km + simple surge.
* **Coupons** (percent/amount off) applied at request.
* **Outbox**: decouple HTTP from payment provider.

### Data Model Changes

```
+ Payment(id, rideId, provider, intentId,
          status: CREATED|CAPTURED|FAILED|CANCELED,
          amount, currency, createdAt, updatedAt)
+ PriceBook(id, city, baseFare, perKm, surgeMultiplier, validFrom, validTo?)
+ Coupon(id, code, percentOff, amountOff, expiresAt, usageCount)
Ride: + distanceKm, + finalAmount, + couponId?
+ Outbox(id, topic, payloadJson, createdAt, processedAt?, attemptCount)
+ RideEvent(id, rideId, type, payloadJson, createdAt)
```

### Key APIs

* `POST /payments/webhook` (provider → your app)
* `POST /rides` accepts optional `couponCode`
* `GET /prices?city=...` (admin/dev)

**Flow**

1. `POST /rides` → price quote → create Payment intent (async via outbox) → return ride.
2. `POST /rides/:id/complete` → enqueue capture event.
3. Worker consumes Outbox → calls provider → updates `Payment` + emits `RideEvent`.

### Infra

* Multi‑stage Dockerfile (small runtime image).
* **Health/readiness** endpoints; **graceful shutdown** (SIGTERM) with worker drain.
* **Observability**: Pino structured logs; Prometheus metrics; OpenTelemetry tracing (Jaeger/Tempo).
* Background worker in same codebase/process (or separate thread) consuming Outbox.

### Tests & Observability

* Contract tests against a **payment provider stub**.
* Dashboards: request rate; error rate; **p95 create→assign**; **p95 complete→capture**.
* Trace seeds: spans across HTTP (controller) → application → domain → worker → provider.

### Exit Criteria

* You can explain **idempotency & outbox** flows and **show traces** across HTTP → worker.

### Stretch

* Dead‑letter queue (DLQ) table for outbox failures with a replayer CLI.

---

# Level 4 — Large (DDD‑ish modular monolith)

**Theme:** Clean seams + async edges, better dispatch.

### Level Target (skills)

* Carve **bounded contexts** and keep domain pure.
* Introduce **optimistic concurrency** and **geo indexes**.
* Version **events & contracts**; use codegen for HTTP + events.
* Observe **use‑case boundaries** with custom span attributes.

### Major Features

* Bounded contexts within one repo: **identity, ride, dispatch, billing, notification**.
* Layering per context: presentation → application → domain → infra.
* Switch nearest‑driver to **PostGIS** or **Redis GEO**.
* **Optimistic concurrency** on driver state to avoid double‑assign.
* **Domain events** (e.g., `RideRequested`, `DriverAssigned`) raised in domain, persisted to outbox.

### Data Model Changes

```
Driver: + version (optimistic lock; increment on updates)
+ Geo index (PostGIS: GIST point) OR Redis GEO set `drivers:online`
Outbox: add partition key (context/topic/version)
```

### Key APIs / Events

**Domain event (persisted to outbox) example:**

```
topic: "ride.requested", version: 1
payload: { rideId, riderId, pickup:{lat,lng}, dropoff:{lat,lng}, requestedAt }
```

Controllers → **application commands** (no domain logic in controllers).

### Infra

* `contracts/` package:

  * OpenAPI for HTTP → types into `libs/contracts-http`.
  * Zod (or Proto) for events → types into `libs/contracts-events`.
* Feature flags for dispatch algorithm variants.

### Tests & Observability

* **Heavy unit tests** at domain layer (invariants, state transitions).
* **Contract tests** between layers (presentation ↔ application ↔ infra).
* Traces around **use‑case boundaries** with attributes: `rideId`, `cityId`, `couponId`.

### Exit Criteria

* Boundaries stable; events versioned; swapping infra adapters (mock→real) doesn’t touch domain code.

### Stretch

* Shadow write path for new dispatch algo behind a flag; compare metrics offline.

---

# Level 5 — Monorepo (apps + libs, team‑ready)

**Theme:** Multiple apps, shared libraries, contracts‑first.

### Level Target (skills)

* Manage a **monorepo** with app/lib boundaries and affected builds.
* API Gateway (Nginx).
* Extract background workloads into **workers**.
* Generate **client SDKs** from OpenAPI; enforce schema compatibility.
* Prepare for **blue/green** deployments and partial rollouts.

### Major Features

```
apps/
  api/                # REST BFF
  worker-billing/     # capture/refund from outbox/event stream
  worker-dispatch/    # assignment retries, requeue, surge calc
libs/
  domain/{ride,dispatch,billing,identity}/
  data-access/prisma/
  util/{logger,config,errors}/
  contracts/{http,events}/
```

* Generated SDKs for clients from OpenAPI (TS/JS); publish `@minigrab/sdk`.
* Release strategy: **semantic versioning** for libs; CI enforces.

### Infra

* **Nx** or **pnpm workspaces**; import boundary rules.
* CI: **affected** builds/tests; Docker layer caching for apps.
* **Blue/green** deployment for `api` (two target pools + router).

### Tests & Observability

* Per‑app e2e + shared domain unit tests.
* Automated schema checks: OpenAPI diff; event schema compat.
* Centralized dashboards per app and per domain.

### Exit Criteria

* Teams iterate on workers independently; **breaking changes** caught via contracts.

### Stretch

* Canary releases with metric‑based rollback (error budget burn).

---

# Level 6 — Microservices (event‑driven, city scale)

**Theme:** Independent deploy/scale, resilient messaging.

### Level Target (skills)

* Design **service boundaries** with **owned databases**.
* Operate **brokers (Kafka/NATS)** with idempotency, retries, backoff, DLQs.
* Implement **Sagas** with compensations; keep system alive during partial outages.
* Shard high‑volume flows; define **SLOs** and alerts that matter.

### Split into services (each owns its DB)

* **identity-service** (users, drivers, auth/KYC)
* **ride-service** (lifecycle, pricing)
* **dispatch-service** (matching, ETA, surge)
* **billing-service** (intents, capture, refunds, ledger)
* **notification-service** (push/SMS/email)
* **gateway** (BFF for mobile/web; aggregates reads)

### Topics & Contracts (Kafka/NATS)

* `ride.requested@v1`, `ride.assigned@v1`, `ride.completed@v1`
* `payment.intent.created@v1`, `payment.captured@v1`, `payment.failed@v1`
* `driver.location.updated@v1`, `driver.state.changed@v1`

### Cross‑service flows (Sagas)

* **PlaceRideSaga:** request → assign → start → complete → capture → receipt
* Compensations: timeout → reassign; payment fail → cancel & optional refund.

### Infra

* Broker + **DLQs**, consumer **idempotency**, **retries/backoff**.
* Per‑service **outbox** (or CDC/Debezium) → broker.
* **SLOs & alerts:** p95 assign time, payment failure rate, DLQ depth, error budget.
* **City sharding key:** `{cityId, rideId}` to avoid hot partitions.

### Tests & Observability

* **Consumer contract tests** (event payloads) for each service.
* **End‑to‑end trace** across services with correlation IDs.
* **Failure drills:** kill billing‑service, verify graceful degradation (rides can still complete w/ pending capture & retries).

### Exit Criteria

* Services scale independently; a service outage doesn’t block ride completion; DLQs are monitored and drained.

### Stretch

* Multi‑region active‑active for read APIs; idempotent exactly‑once style processing via transaction + outbox.

-------
Check list
* NestJS monolith (scaffolded app with modules per feature)
* Correlation-ID middleware across all requests
* Structured Pino logging with correlation IDs
* Idempotency on POST /rides (Idempotency-Key header, in-memory store)
* Basic error handling: 400 for invalid transitions, 404 for not found, 409 for conflicts
* Happy-path E2E test (request → accept → complete)
* Basic tracking/metrics counters (log ride_created_total, etc.)
