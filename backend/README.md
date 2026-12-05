# Nusuk Group Extension backend

The Express API persists user accounts, settings, visible group snapshots, preparation records, and activity history in MongoDB. It does not access Nusuk credentials or submit actions to Nusuk.

## Setup

Requires Node.js 20.19+ and MongoDB. From `backend/`:

```sh
npm install
cp .env.example .env
# Set a random JWT_SECRET with at least 32 characters and MONGODB_URI
npm run dev
```

Configure `CLIENT_URL` to the dashboard's exact origin. In production, this must be set; the localhost default is development-only. For a Chrome extension, set `EXTENSION_ORIGIN` to its exact `chrome-extension://<extension-id>` origin. The extension dashboard uses the backend only if built with `VITE_API_URL` set to the API origin (for example `http://localhost:5000`) and a bearer token is available.

## Authentication and routes

Register with `POST /api/auth/register` (`name`, `email`, `password`, minimum 10 characters) or log in with `POST /api/auth/login`. Send the returned token as `Authorization: Bearer <token>`.

- `GET /api/health` — service and MongoDB status
- `GET /api/auth/me` — current user
- `GET|PATCH /api/settings` — persistent per-user preferences
- `GET /api/groups?sourceTabId=...` — latest visible groups
- `POST /api/groups/snapshot` — persist the current content-reader snapshot
- `POST /api/groups/prepare` — record selected groups for the user's manual next step
- `GET|DELETE /api/activity` — list or clear the authenticated user's activity

All API errors use JSON `{ "error": "..." }`; validation responses include field details. Auth endpoints are rate-limited. User data is always scoped by the signed-in user ID.

## Render deployment

The repository-root `render.yaml` defines a Node web service rooted at `backend/`. Create the service from that Blueprint and provide these environment values in Render:

- `MONGODB_URI`: MongoDB Atlas connection string for a database user with only the required application database permissions.
- `JWT_SECRET`: Render generates a secure value through the Blueprint.
- `CLIENT_URL`: exact production dashboard origin. For a packaged Chrome extension, use the actual `chrome-extension://<extension-id>` origin.
- `EXTENSION_ORIGIN` (optional): exact extension origin when it is different from `CLIENT_URL`.
- `NODE_ENV`: set to `production` by the Blueprint.

The service binds to Render's `PORT` on `0.0.0.0`; its health-check path is `/api/health`. Add Render's outbound IP addresses to the Atlas project's Network Access allowlist, and keep Atlas credentials only in Render's environment settings. Do not commit `.env` files.

The backend's production start command is `npm start`. Its startup waits for MongoDB to connect, so an invalid URI or Atlas network/access configuration prevents the server from starting rather than accepting requests without persistence.

## Checks

```sh
npm test
npm run check
```
