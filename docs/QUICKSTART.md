# IUGA Website Quickstart

Run the Informatics Undergraduate Association website on your computer.

## Prerequisites

- Node.js 22 (22.12 or later) and npm. See the [Dockerfile](../Dockerfile) for the exact production image.
- Git.
- Docker Desktop or Docker Engine 28+ for the backend. Older engines may expose ports published to localhost to other hosts on the same network. Frontend-only work does not need Docker.

## Installation

```bash
git clone https://github.com/UW-IUGA/iuga-web-app
cd iuga-web-app
npm run setup
```

The setup script installs the root, frontend, and backend dependencies from their lockfiles.

## Running the App

Run these commands from the repository root.

### Full stack

Start Docker. If `backend/env/.env.dev` doesn't exist, create it from the template:

```bash
mkdir -p backend/env
if [ ! -e backend/env/.env.dev ]; then
  cp backend/.env.example backend/env/.env.dev
fi
```

If you just created the file, replace `SESSION_SECRET_DEV` with a strong random value. You do not need to set `DB_URI` for local startup.

```bash
npm start
```

`npm run dev` does the same thing. It starts or reuses this checkout's MongoDB replica set, starts Express, then points Vite's `/api` proxy at Express. Open the Vite URL printed in the terminal, usually **http://localhost:3000**. Open Shop to verify that the catalog loads through the proxy.

The backend prefers `PORT` (normally 7777). If another process holds that port, the backend selects the next available one. Vite also picks another port if 3000 is occupied.

### Parallel checkouts / worktrees

Run `npm start` in each checkout and open the Vite URL that checkout prints. Each checkout gets a separate MongoDB replica set on a Docker-selected loopback port. Local startup ignores `DB_URI` from the shell and environment file, so copied values cannot make worktrees share a database.

Ctrl+C stops Express and Vite. MongoDB keeps its data for the next run from the same checkout. The helper does not import existing databases or delete containers.

### Frontend only (hot reload)

```bash
npm run frontend
```

Most pages use mock data. Shop calls `/api` even in development, so use full-stack startup for Shop or other features that need the API. A standalone Vite server does not follow a backend that moves to another port.

### Backend only

```bash
npm run backend-dev
```

This uses `backend/env/.env.dev` and the same managed database as full-stack startup. To serve the website from Express rather than Vite, first run `npm run build --prefix frontend -- --mode development`. For database-only tools, see the [backend database guide](BACKEND.md#local-mongodb-helper).

## Environment Setup

### Backend environment files

Copy [the tracked template](../backend/.env.example) to the ignored file for your command. Do not commit credentials.

| Command | File |
|---|---|
| Root `npm start` or `npm run backend-dev` | `backend/env/.env.dev` |
| Root `npm run backend-debug` | `backend/env/.env.debug` |
| `npm run deploy` from `backend/` | `backend/env/.env.prod` if it exists. Deployed containers get their settings from Jenkins instead. |

For local startup, keep `DEPLOY_ENV=development` and set `SESSION_SECRET_DEV`. To use the debug command, create `backend/env/.env.debug` from the same template and set a local session secret.

Deployment does not start a local database or move an explicitly configured port. It uses the deployment environment's `DB_URI`, `PORT`, and session secret. See [Deployment](DEPLOYMENT.md) for production and staging setup.

### Frontend environment

Standalone Vite proxies `/api` to `http://localhost:7777` by default. Set `VITE_API_URL` in `frontend/.env.development` to point it at a different backend. Full-stack startup supplies the selected backend URL instead.

Vite requires `VITE_API_URL` at production build time. Express serves the built files and the browser makes same-origin requests to `/api`. For more about the frontend environment and authentication, see [Frontend](FRONTEND.md).

## Next Steps

| If you want to… | Read this |
|---|---|
| Understand the project structure | [Architecture](ARCHITECTURE.md) |
| Add a feature or run tests | [Development](DEVELOPMENT.md) |
| Work on the frontend | [Frontend](FRONTEND.md) |
| Work on the backend | [Backend](BACKEND.md) |
| Deploy the app | [Deployment](DEPLOYMENT.md) |
| Maintain the live app | [Maintainers](MAINTAINERS.md) |
| Fix a startup problem | [Troubleshooting](TROUBLESHOOTING.md) |
