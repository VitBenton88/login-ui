# Login UI

A React frontend for my [simple-auth](https://github.com/VitBenton88/simple-auth) backend: sign in, register, view and update your account, and (for admins) manage users and read the audit log.

## Getting started

Requires Node.js 22.12 or newer, and a running simple-auth instance (by default on `http://localhost:3000`).

```sh
npm install
npm run dev
```

In development, Vite proxies `/auth`, `/users` and `/logs` to simple-auth (see [vite.config.js](vite.config.js)), so the app and API share an origin and the refresh cookie just works. Setting `VITE_API_URL` makes the app call that URL directly instead (the proxy targets it too, but goes unused), so the same CORS and parent-domain rules as production apply — see below.

| Script | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Vitest) |

CI runs lint, tests and the build on every pull request and push to `main`.

## Configuration

| Variable | Description | Default |
|---|---|---|
| `VITE_API_URL` | Base URL of the simple-auth API (no trailing slash), e.g. `https://api.example.com`. Leave unset for local dev or when this app is served from the same origin as simple-auth. Read at **build time**: changing it means rebuilding. | *(none — relative paths)* |

See [.env.example](.env.example).

## Deploying alongside simple-auth

simple-auth's refresh-token cookie is `httpOnly` and `SameSite=Strict`. That means **this app and simple-auth must be deployed on the same parent domain** — e.g. `app.example.com` (this app) and `api.example.com` (simple-auth) — for silent session refresh and logout to work at all. `SameSite=Strict` blocks the cookie from ever being sent between genuinely unrelated domains (different registrable domains), regardless of CORS or `VITE_API_URL` configuration; there is no client-side fix for that if the two are hosted on unrelated domains.

Once the domains line up, also set simple-auth's `CORS_ORIGIN` env var to this app's deployed origin (see [simple-auth's README](https://github.com/VitBenton88/simple-auth#environment-variables)) — the API rejects cross-origin credentialed requests from anywhere else.
## Sessions and token storage

simple-auth issues a 15-minute access token and a 7-day refresh token (the `httpOnly` cookie above). This app keeps the access token in `localStorage` so every open tab shares one session, and refreshes it silently: any request that comes back `401` triggers one refresh and one retry (`authFetch` in [src/api.js](src/api.js)).

- **Refreshes are serialised across tabs.** simple-auth rotates the refresh token on every use and treats a replayed older one as theft, revoking every session. A Web Lock (`navigator.locks`) ensures only one tab refreshes at a time; the others adopt the token it stored.
- **Sign-in, sign-out and session expiry are broadcast** to other tabs over a `BroadcastChannel`.
- **Only a rejected refresh ends the session.** Network failures and server errors leave you signed in so you can retry.

Storing the access token in `localStorage` is an accepted tradeoff: script injected into this origin (XSS) could read it. The exposure is bounded by the token's 15-minute lifetime, and the long-lived refresh token stays in an `httpOnly` cookie that scripts cannot read.
