# DriveNow - Deployment (Render)

Live application: https://drivenow-ydm8.onrender.com

One Render web service runs the REST API and also serves the built React app, so everything is on one HTTPS address. The database is a managed PostgreSQL instance on the same platform.

## 1. Create the database

1. Render dashboard -> **New** -> **Postgres** -> name `drivenow-db`, plan **Free**.
2. When the status is *Available*, open **Connect**. There are two addresses:
   - **Internal Database URL**: used by the web service.
   - **External Database URL**: used from your own computer.

Both contain the password. Never commit them or share them.

## 2. Create the tables and demo data

In PowerShell, inside the `server` folder:

```powershell
$env:DATABASE_URL="EXTERNAL_DATABASE_URL?sslmode=require"
npm run db:setup
Remove-Item Env:DATABASE_URL
```

Warning: `db:setup` deletes and recreates all DriveNow tables.

## 3. Create the web service

**New** -> **Web Service** -> select the GitHub repository:

| Field | Value |
|---|---|
| Runtime | Node |
| Build Command | `cd server && npm ci && cd ../client && npm ci && npm run build` |
| Start Command | `cd server && npm start` |
| Instance Type | Free |

Environment variables:

| Key | Value |
|---|---|
| `DATABASE_URL` | Internal Database URL |
| `JWT_SECRET` | a long random string |
| `TRUST_PROXY` | `1` |
| `NODE_VERSION` | `22` |

`render.yaml` describes the same web service as a Render Blueprint.

## 4. Publish a new version

1. Push to `main` and wait until GitHub Actions is green.
2. Render dashboard -> the web service -> **Manual Deploy** -> **Deploy latest commit**.

## 5. Notes

- The free service sleeps when it has no traffic, so the first request can take about a minute.
- The free database is temporary. Take a backup or move to another plan before it expires.
- Secrets are only in the environment settings of Render, not in the code or on GitHub.
