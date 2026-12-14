[![Build and deploy](https://github.com/OliverFlecke/balut/actions/workflows/main.yml/badge.svg)](https://github.com/OliverFlecke/balut/actions/workflows/main.yml)

# Balut on the web

A small front-end version of the [Balut](<https://en.wikipedia.org/wiki/Balut_(game)>) game!

## Development

Install dependencies with `pnpm install`.
Run single player locally on [localhost:3000](http://localhost:3000) with `pnpm dev`.

Multiplayer runs in a Cloudflare Worker with a Durable Object per game, so test it with the built app on one origin:

```sh
pnpm exec cf dev --port 8787
```

This serves the app and the game API on [localhost:8787](http://localhost:8787). Run the game rule tests with `pnpm test`.

## Deployment

Deployment can be done from the CLI with `pnpm deploy`. This will build the application into static assets and deploy them, together with the multiplayer Worker, to Cloudflare Workers.
