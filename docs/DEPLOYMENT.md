# Deployment Guide

> **Audience:** Developers and maintainers deploying IUGA Web App.
> **Pipeline:** GitHub → Jenkins → Docker → Production server.
> **Reference:** [Architecture overview](ARCHITECTURE.md), [Quickstart](QUICKSTART.md), [Maintainers](MAINTAINERS.md), [Troubleshooting](TROUBLESHOOTING.md).

---

## Pipeline Overview

Every deployed environment (staging, production) follows the same five-stage pipeline:

| Stage | What happens | Responsibility |
|---|---|---|
| Checkout | Jenkins clones `github.com/UW-IUGA/iuga-web-app` (production checks out `*/main`; staging uses `checkout scm` with the job set to `*/dev`) using the `github_classic` credential. | Jenkins |
| Build | `docker build` receives `--build-arg DEPLOY_ENV` and the public `--build-arg VITE_API_URL` for the target environment. | Jenkins |
| Push to Registry | `docker push` to Docker Hub after authenticating with the `dockerhub` credential. | Docker Hub |
| Deploy | Start the candidate on a temporary port and check `/readyz`. If it fails, keep the live container. If it passes, replace the live container and check it again. | Deployment host |
| Status report | Jenkins posts a commit status to GitHub (`iuga/jenkins/cicd/<env>`). | Jenkins |

### Trigger

- **Production:** Deploy manually. When you’re ready to release, open the [`iuga.info` Jenkins job](https://jenkins.iuga.info/job/iuga.info/) and click **Build Now**. The job checks out the current `main` branch (`*/main`). Merging or pushing to `main` does not deploy automatically, so an accidental push won’t change the live site. Confirm that `main` contains the commit you intend to deploy before starting the job.
- **Staging:** A push to the `dev` branch triggers the staging pipeline. The `staging.iuga.info` job builds `*/dev`, so staging mirrors `dev` against its own `staging` database.

> **Note:** There is no `staging` branch and no deployed dev site. Develop locally against the Docker database ([DEVELOPMENT.md](DEVELOPMENT.md)); staging deploys `dev`; production deploys `main`.

### Pull request previews

Pull requests also get a frontend-only preview on Netlify, built by GitHub Actions. That pipeline is separate from Jenkins: it does not deploy the backend and uses mock data. See [Pull Request Previews](NETLIFY_PREVIEWS.md).

---

## Jenkinsfile Comparison


### `staging.jenkinsfile` (Staging)

- **Source:** `checkout scm`; the Jenkins job builds `*/dev`
- **Image name:** `iuga/iuga-web-app-staging`
- **Container name:** `iuga-web-staging`
- **Host port:** `7777` → container port `7777`
- **Network:** `iuga-server-config_default`
- **Volume:** `/var/lib/iuga-web-app/uploads/staging:/app/backend/public/uploads`
- **DB credentials:** `DB_URI_STAGING` (Jenkins Secret text credential, injected as the `DB_URI` env var), `SESSION_SECRET_STAGING` (injected as runtime `SESSION_SECRET_STAGING`)
- **Discord:** `discordPublicKey: true`, so the Discord credentials listed in [DISCORD.md](DISCORD.md#secrets-in-jenkins) are bound and forwarded to the container. nginx must let `/api/v1/discord/` through without the site password (see `iuga-server-config`).
- **Database:** The `staging` database on MongoDB Atlas, reached with a database user that has `readWrite` on `staging` only. Do not copy production data into it.
- **Shop checkout:** `shopManualCheckout: false`, so the Venmo checkout routes return 503. The database change does not enable checkout.
- **Deploy pattern:** health-gated candidate swap; temp port `7779` → live port `7777`; tags images `:${BUILD_NUMBER}` and `:last-good`
- **Commit status context:** `iuga/jenkins/cicd/staging`

### `prod.jenkinsfile` (Production)

- **Image name:** `iuga/iuga-web-app-production`
- **Container name:** `iuga-web-prod`
- **Host port:** `8888` → container port `7777`
- **Network:** `iuga-server-config_default`
- **Volume:** `/var/lib/iuga-web-app/uploads/prod:/app/backend/public/uploads`
- **DB credentials:** `DB_URI` (Jenkins Secret text credential, injected as `DB_URI` env var), `SESSION_SECRET_PROD` (injected as runtime `SESSION_SECRET_PROD`)
- **Discord:** `discordPublicKey: true`, so the Discord credentials listed in [DISCORD.md](DISCORD.md#secrets-in-jenkins) are bound and forwarded to the container
- **Database:** The `test` database on MongoDB Atlas (`Cluster0`). The production URI names no database, so the driver uses `test`.
- **Shop checkout:** Production builds keep checkout closed. Officer order review and pickup stay available.
- **Deploy pattern:** health-gated candidate swap; temp port `8890` → live port `8888`; tags images `:${BUILD_NUMBER}` and `:last-good`
- **Commit status context:** `iuga/jenkins/cicd/prod`

---

## Credential Categories

Jenkins requires these credential IDs (values are **not** in this repository):

| Credential ID | Type | Purpose |
|---|---|---|
| `github_classic` | Username+Password | GitHub API authentication for checkout and commit status updates |
| `dockerhub` | Username+Password | Docker Hub login for image push |
| `DB_URI` | Secret text | MongoDB connection URI for dev and production; injected into the app as the `DB_URI` env var |
| `DB_URI_STAGING` | Secret text | MongoDB connection URI for the `staging` database; injected into the staging app as the `DB_URI` env var |
| `SESSION_SECRET_STAGING` | Secret text | Staging session signing secret; injected as runtime `SESSION_SECRET_STAGING` |
| `SESSION_SECRET_PROD` | Secret text | Production session signing secret; injected as runtime `SESSION_SECRET_PROD` |

---

## Docker Build Process

The [Dockerfile](../Dockerfile) is a multi-stage build:

1. **Build stage** (`FROM node:22.23.5-alpine AS build`)
   - Copies `frontend/` into `/app/frontend`
   - Installs npm dependencies
   - Embeds the public `VITE_API_URL` supplied by the deployment pipeline:

     | `DEPLOY_ENV` | API URL in build | Served domain |
     |---|---|---|
     | `staging` | `https://staging.iuga.info` | `staging.iuga.info` (via nginx proxy) |
     | `production` | `https://iuga.info` | `iuga.info` (via nginx proxy) |

   - Runs `npm run build`

2. **Runtime stage** (`FROM node:22.23.5-alpine`)
   - Installs `tzdata` (sets `TZ=America/Los_Angeles`) and `git`
   - Copies `backend/` into `/app/backend`
   - Copies built frontend from build stage into `/app/frontend/build`
   - Exposes `$PORT` (default 7777)
   - Runs `npm run deploy` from `backend/` with local development mode disabled. Jenkins supplies runtime settings when it starts the container. The script also loads `backend/env/.env.prod` if the file exists, but deployed images don't need one.

---

## Runtime Architecture

```
                         External nginx
                              │
                    ┌─────────┴──────────┐
                    │ iuga-server-config  │
                    │  _default network  │
                    └─────────┬──────────┘
                              │
              ┌───────────────┴───────────────┐
              │                               │
       iuga-web-staging                 iuga-web-prod
       :7777 → :7777                    :8888 → :7777
         │                    │                    │
         │              ┌─────┴─────┐              │
         │              │  mongo:27017 (MongoDB container via external config)
         │              └───────────┘
         │
    MongoDB Atlas (dev)
```

### Deploy-time health-gated swap (try and fall back)

Every deploy follows this flow per environment. The old container keeps serving while the candidate is checked. The swap and any rollback can briefly interrupt service:

```
                       ┌────────────────────────────────────────────────────────┐
                       │ 1. Build & push image iuga/iuga-web-app-<env>:${BUILD_NUMBER} │
                       └───────────────────────────┬────────────────────────────┘
                                                   ▼
                       ┌────────────────────────────────────────────────────────┐
                       │ 2. Start candidate on TEMP port                       │
                       │    (old container untouched — still serving on live)   │
                       └───────────────────────────┬────────────────────────────┘
                                                   ▼
                       ┌────────────────────────────────────────────────────────┐
                       │ 3. Health check  GET /readyz  (up to 180s)             │
                       └──────────┬─────────────────────────────┬───────────────┘
                                  │ healthy (200)               │ failure
                                  ▼                             ▼
        ┌─────────────────────────────────────┐   ┌──────────────────────────────────┐
        │ 4. Swap: retire old container,      │   │ 5. Remove candidate, pipeline    │
        │    run new image on LIVE port       │   │    FAILS — previous working      │
        └──────────────────┬──────────────────┘   │    container keeps serving       │
                           ▼                       └──────────────────────────────────┘
        ┌─────────────────────────────────────┐
        │ 6. Re-check new container on live   │
        │    port (up to 30s)                 │
        └──────────┬──────────────────────────┘
                   │ failure
                   ▼
        ┌─────────────────────────────────────┐
        │ 7. Rollback: re-run the :last-good  │
        │    image on live port, pipeline     │
        │    FAILS                            │
        └─────────────────────────────────────┘
```

On a successful deploy, the image is tagged `:last-good` so the fallback image is always the last build that passed the health check.

### What is managed by this repository

- Application code (backend Express server + frontend React SPA)
- Docker build
- Jenkins pipeline definitions (`staging.jenkinsfile`, `prod.jenkinsfile`)

### What is NOT managed by this repository (external boundaries)

- **Jenkins server:** URL, configuration, plugins, and credential storage are outside this repo.
- **Nginx reverse proxy:** TLS termination and domain routing are configured externally (likely in a separate `iuga-server-config` repository or host config).
- **MongoDB container:** The `mongo` service and the `iuga-server-config_default` Docker network are created and managed externally.
- **MongoDB Atlas cluster:** Dev database is a SaaS resource configured outside this repo.
- **Docker Hub account:** The `iuga/` organization on Docker Hub is managed separately.
- **DNS records:** `staging.iuga.info` and `iuga.info` are configured outside this repo.
- **Upload volume directory:** `/var/lib/iuga-web-app/uploads/` must exist on the host before deployment.

---

## How to Verify a Deployment

### 1. Check Jenkins build status

Navigate to the Jenkins job for the target environment and confirm the pipeline is green. Alternatively, check the GitHub commit status (look for `iuga/jenkins/cicd/<env>`).

### 2. Check the container is running

```bash
# Requires host access
docker ps --filter name=iuga-web-<env>   # e.g., iuga-web-prod, iuga-web-staging
```

Expected output: `STATUS Up <time>`, port mapping matches the table above.

### 3. Check the application health

```bash
# From the host
curl -s -o /dev/null -w "%{http_code}" http://localhost:<port>/readyz
# Staging: 7777, Prod: 8888
```

Expected: `200`

### 4. Check API endpoint

```bash
curl -s https://<domain>/api/v1/   # Replace with target domain
```

Expected: JSON response (empty array or API result — not a 404/502).

### 5. Check container logs for startup errors

```bash
docker logs iuga-web-<env> --tail 50
```

Expected: The last lines should show:
```
[startup] connecting to mongodb at <ISO timestamp>
[startup] successfully connected to mongodb after <N>ms
[startup] mongoose models created after <N>ms
[startup] Listening at 0.0.0.0:7777 after <N>ms
```

### 6. Check image was pushed to Docker Hub

Visit `https://hub.docker.com/r/iuga/iuga-web-app-<env>/tags` and confirm a tag for the latest `BUILD_NUMBER` exists. After a successful deploy, the matching `last-good` tag is also updated — that tag always points at the last build that passed the health check.

---

## Release Notes

### Shop order review (`/admin/shop/orders`)

Before deploying this release:

- **Replica set:** officer payment changes (Mark paid, Change status, drop, refund, and amount received) run in transactions, so they need a replica set. Order review itself is available whether or not `SHOP_MANUAL_CHECKOUT_EXPOSED` is set.
- **Orders and holds:** Before deploying this storage change, stop writes to the old collections, then run the maintainer's migration, which lives outside this repository. It copies and reshapes `shoppurchases` into `orders` and `shopholds` into `inventoryholds`. Verify the record counts, totals, and links before starting the new app. Keep the legacy collections intact. After the new app accepts writes, rolling back the app alone would hide those writes from the old app.
- **Indexes:** Mongoose builds the indexes on the new collections at startup, including `{ "payment.status": 1, confirmedAt: 1, _id: 1 }` and `{ confirmedAt: 1, _id: 1 }` on `orders`.
- **Schemas:** the review fields and indexes live in `backend/schemas`. Include schema changes in the same pull request as the app changes that use them.
- **Officer roles:** permissions come only from role assignments, not from `uType`. Give officers the `shop.purchases.review` permission before or right at deploy, or they lose order tools. See [Maintainers Guide §2.7](MAINTAINERS.md#27-give-an-officer-access).

---

## Rollback

The pipeline checks the candidate before replacing the live container. If the new live container fails its check, the pipeline attempts a rollback. The swap and rollback can interrupt service:

1. **Before the swap:** the new build starts as a candidate on a temp port and is health-checked against `GET /readyz` (up to 180s). If it fails, the candidate is removed, the old container keeps serving, and the pipeline fails — **no action needed**.
2. **After the swap:** the new live container is re-checked on the live port (up to 30s). If it fails, the pipeline automatically rolls back to the `:last-good` image (the last build that passed the health check) and reports failure.
3. **Build tags:** Jenkins publishes each image under its build number. Check Docker Hub for the exact tag before relying on it for recovery.

### If automatic rollback fails

Check the Jenkins log and verify the live port using [the deployment checks above](#how-to-verify-a-deployment). If the site is still down, involve the deployment maintainer before removing or replacing containers. A manual recovery needs the correct image tag, runtime credentials, network, and uploads mount. Use the matching Jenkinsfile and [`ci/deploy.groovy`](../ci/deploy.groovy) as the reference. Automatic rollback turns off shop checkout; don't re-enable it until the maintainer verifies the recovered build.

---

## Common Port Reference

| Environment | Internal Port | Host Port | Container Name |
|---|---|---|---|
| Staging | 7777 | 7777 | `iuga-web-staging` |
| Production | 7777 | 8888 | `iuga-web-prod` |

### Shared host port allocation

All environments deploy to the same host, along with services from other repositories. Every published port must be unique across all of them, including candidate ports. A candidate port is only held while a deploy health-checks the new build (container `iuga-web-<env>-candidate`); it is released before the live swap.

| Host Port | Owner | Defined in |
|---|---|---|
| 7777 | Staging site (live) | `staging.jenkinsfile` |
| 7778 | Development admin console (`dev-admin.iuga.info`) | `UW-IUGA/iuga-admin-console` |
| 7779 | Staging site (candidate) | `staging.jenkinsfile` |
| 8888 | Production site (live) | `prod.jenkinsfile` |
| 8889 | Production admin console (`admin.iuga.info`) | `UW-IUGA/iuga-admin-console` |
| 8890 | Production site (candidate) | `prod.jenkinsfile` |

The admin console rows were read from its Jenkins build logs in October 2026; this repository does not control them. The notification service jobs (`email-service-dev`, `email-service-prod`) publish no host ports.

When changing or adding a port:

1. Confirm the port is free on the host (`docker ps --format '{{.Names}}\t{{.Ports}}'` and `ss -ltn`; requires host access).
2. Update the `cfg` map in the jenkinsfile and this table.
3. If another repository's port changed, update `EXTERNAL_PORTS` in `ci/test/pipeline-ports.test.js`. That test fails when two deployments claim the same port.

The Node process binds to `0.0.0.0` in these environments so Docker and the host port mapping can reach it. External access is still expected to go through the documented host mapping and nginx.

---

## Related Documents

- [Maintainers Guide](MAINTAINERS.md) — Safe monitoring and maintenance procedures.
- [Troubleshooting Guide](TROUBLESHOOTING.md) — Common failures and diagnosis sequences.
- [README](../README.md) — Project overview, scripts, and quickstart.
