# microservice-template

Production-ready Node.js microservice template using **Fastify + Drizzle ORM + Redis + Vitest**, following hexagonal (ports & adapters) architecture.

Clone this for any new microservice — all key decisions are already made.

---

## Stack

| Layer | Technology |
|---|---|
| Framework | Fastify 5 |
| Database | PostgreSQL + Drizzle ORM |
| Cache / Rate Limiting | Redis (ioredis) |
| Auth | JWT (validates tokens from `microservice-auth`) |
| Validation | Zod |
| Tests | Vitest |
| Language | TypeScript (ESM) |
| Container | Docker multi-stage + non-root user |

---

## Project Structure

```
src/
├── config/        # env.ts (Zod validation), logger.ts
├── core/
│   ├── domain/    # Entities + repository interfaces (no infra imports)
│   └── use-cases/ # Pure business logic
├── infra/
│   ├── db/        # Drizzle schema + connection
│   ├── cache/     # Redis client
│   └── repositories/  # Drizzle implementations
└── web/
    ├── middlewares/   # jwt-auth, rate-limiter
    ├── schemas/       # Zod request schemas
    └── routes/        # Fastify plugins (deps injected via options)
tests/
└── use-cases/     # Vitest unit tests (all mocked, no DB/Redis needed)
```

---

## Quick Start

```bash
# 1. Clone and rename
git clone https://github.com/zandrij/microservice-template microservice-new
cd microservice-new

# 2. Install dependencies
npm install

# 3. Configure environment
cp .env.example .env
# Edit .env with your values

# 4. Start infrastructure
docker compose up postgres redis -d

# 5. Generate and apply schema
npm run db:generate
npm run db:migrate

# 6. Run dev server
npm run dev
```

---

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Development with hot reload (tsx watch) |
| `npm run build` | TypeScript compile to `dist/` |
| `npm start` | Run compiled production build |
| `npm test` | Run all Vitest unit tests |
| `npm run test:watch` | Watch mode |
| `npm run db:generate` | Generate Drizzle migration |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Open Drizzle Studio (DB GUI) |

---

## Architecture Principles

### 1. Dependency Injection in `bootstrap()`

All repos and use-cases are instantiated **once** in `src/index.ts` and passed as typed options to route plugins. No module-level singletons.

```ts
// src/index.ts
const itemRepo = new DrizzleItemRepository(db);
const createItem = new CreateItem(itemRepo);

await fastify.register(itemRoutes, { prefix: "/api/v1", createItem });
```

### 2. Pure Domain Layer

`src/core/` has **zero imports from `src/infra/`**. Use-cases depend only on repository interfaces.

### 3. Atomic Rate Limiting

Uses `SET NX + INCR` pattern — avoids the race condition between `INCR` and `EXPIRE`.

### 4. Environment Validation

If a required env variable is missing, the process exits immediately with a clear error — never silently in runtime.

### 5. Tests Without Infrastructure

All unit tests use Vitest mocks. No DB or Redis connections needed to run tests.

---

## Security Checklist (per microservice)

- [ ] `.env` in `.gitignore` from commit zero
- [ ] Secrets generated with `node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"`
- [ ] Explicit `CORS_ORIGIN` domains in production
- [ ] Rate limiter active on public endpoints
- [ ] JWT verified on all protected routes
- [ ] Docker: remove `ports` from postgres/redis in production `docker-compose.yml`
- [ ] Container runs as non-root user

---

## Production Docker

```bash
docker compose up -d
curl http://localhost:3001/health
```

See `Dockerfile` and `docker-compose.yml` for details.  
**Before production:** remove `ports` from `postgres` and `redis` services in `docker-compose.yml`.

---

## Adapting for a New Microservice

1. Replace `Item` entity in `src/core/domain/item.entity.ts`
2. Update `src/core/domain/item.repository.ts` with your methods
3. Implement in `src/infra/repositories/item.repository.impl.ts`
4. Write use-cases in `src/core/use-cases/`
5. Add routes in `src/web/routes/` using the `FastifyPluginOptions` DI pattern
6. Wire everything in `src/index.ts` `bootstrap()`
7. Write tests in `tests/use-cases/`
