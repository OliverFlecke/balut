[![Build and deploy](https://github.com/OliverFlecke/balut/actions/workflows/main.yml/badge.svg)](https://github.com/OliverFlecke/balut/actions/workflows/main.yml)

# Balut on the web

A small front-end version of the [Balut](<https://en.wikipedia.org/wiki/Balut_(game)>) game!

## Development

Install dependencies with `pnpm install`.
Run single player locally on [localhost:3000](http://localhost:3000) with `pnpm dev`.

Multiplayer and login run in a Cloudflare Worker with a Durable Object per game, so test them with the built app on one origin. Stop `pnpm dev` first, since both use port 3000:

```sh
pnpm exec cf dev --port 3000
```

This serves the app, the game API and `/auth/*` on [localhost:3000](http://localhost:3000). Login needs `.dev.vars` with `OIDC_CLIENT_ID` and `SESSION_SECRET` (see `.dev.vars.example`), and the Auth0 app must list `http://localhost:3000/auth/callback` as a callback URL. Run the game rule tests with `pnpm test`.

## Deployment

Deployment can be done from the CLI with `pnpm deploy`. This will build the application into static assets and deploy them, together with the multiplayer Worker, to Cloudflare Workers.
