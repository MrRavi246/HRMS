# CMK HRMS — Backend (Express REST API)

Express 4 + TypeScript REST API with Prisma ORM (MySQL) and Socket.io. Serves the
React client in the repo root (`../src`). Multi-tenant: data is scoped to `Company`.

## Stack

- **Runtime**: Node.js (>=18), TypeScript 5, ESM (`.js` import specifiers required)
- **Framework**: Express 4
- **ORM**: Prisma 5, client generated to `prisma/generated/client`
- **DB**: MySQL
- **Realtime**: Socket.io (see `src/services/socket.service.ts`)
- **Auth**: JWT bearer tokens (`src/middleware/auth.middleware.ts`)

## Commands

```bash
npm install                 # installs deps; postinstall runs prisma generate
npm run dev                 # tsx watch src/index.ts
npm run build               # prisma generate + tsc  →  dist/
npm run start               # prisma generate + node dist/index.js
npm run prisma:db:push      # push schema to the database (dev)
npm run prisma:generate     # regenerate the Prisma client after schema edits
npm run prisma:seed         # tsx src/seed.ts
```

## Layout

- `src/index.ts` — app bootstrap, middleware, Socket.io wiring
- `src/routes/` — one router per domain, mounted in `src/routes/index.ts` under `/api/*`
- `src/controllers/` — thin HTTP handlers; parse input, call services, shape responses
- `src/services/` — business logic and all Prisma access
- `src/middleware/` — `authenticate`, RBAC guards (e.g. `taskRbac.middleware.ts`), uploads
- `src/validators/` — request validation
- `src/utils/response.ts` — `sendSuccess` / `sendError` / `sendNotFound` / `sendForbidden`
- `prisma/schema.prisma` — data model; generated client output is `prisma/generated/client`

## Conventions

- **ESM imports** use `.js` extensions even for `.ts` files (e.g. `../services/task.service.js`).
- **Multi-tenancy**: every query is scoped by `companyId` from the authenticated user.
- **Auth**: `req.user` is populated by `authenticate`; role checks via `normalizeRole`
  and RBAC middleware. Roles: `super_admin`, `hr_manager`, `department_manager`, `employee`.
- **Responses**: always go through `src/utils/response.ts` helpers, never raw `res.json`.
- **Services own Prisma**: controllers should not call Prisma directly.
- **Realtime**: after a mutation, emit the matching Socket.io event so connected
  clients update live (see `socket.service.ts` emit methods).
- After editing `schema.prisma`, run `npm run prisma:generate` (and `prisma:db:push` in dev).

## Agent skills

- [prisma-client-api](../.agents/skills/prisma-client-api/): Prisma client query and schema conventions

## Specs

Design specs live in `../docs/specs/` (format `NNNN-title.md`).
