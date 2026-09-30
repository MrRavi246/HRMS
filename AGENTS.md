# CMK HRMS (Human Resource Management System)

## Stack

- **Language / Runtime**: TypeScript 5, Node.js (>=18)
- **Frontend**: React 18, Vite, Tailwind CSS, TanStack Query, Lucide React
- **Backend**: Express 4, Prisma ORM 5, MySQL, Socket.io
- **Package manager**: npm

## Build approach

<TBD, set by /scope>

## Commands

```bash
# Install dependencies
npm install
npm --prefix backend install

# Dev server (concurrent frontend and backend)
npm run dev

# Build for production
npm run build

# Database sync and seed
npm run db:push
npm run db:seed
```

## Specs

Stored in `docs/specs/`. Format: `docs/specs/NNNN-title.md`.

## Rules

- Fullstack structure: client application in `src/`, REST API server in `backend/`.
- Frontend state is managed in `HRMSContext` with initial data fallbacks in `src/data/`.
- Backend data layer uses Prisma ORM with client output at `backend/prisma/generated/client`.
- Authentication uses JWT bearer tokens with role access checks across routes.
- Multi tenant design with data scoped to `Company` and `Employee` records.
- Styling uses Tailwind CSS with theme CSS variables for light and dark modes.
- Keyboard shortcuts support both Windows and Mac platforms using `ctrlKey` and `metaKey`.

## Agent skills

- [prisma-client-api](.agents/skills/prisma-client-api/): `prisma/skills@prisma-client-api`, Prisma client query and schema conventions

## Context files

- [backend/AGENTS.md](backend/AGENTS.md): Express REST API with Prisma ORM and MySQL

_Drafted by /audit from the repo, worth a quick human pass. Edit freely: once a line stops matching this draft, later runs treat it as curated and will flag rather than overwrite it._
