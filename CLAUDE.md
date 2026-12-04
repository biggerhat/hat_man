# CLAUDE.md

Guidance for Claude Code in this repository.

## Overview

The Hat Man (repo: hat_man) is a Discord bot that queries the BiggerHat.net v1 TOS API (`/api/v1/tos/`) for The Other Side tabletop game information. It is the sibling of `../hat_golem` (Malifaux) and follows its conventions: slash commands plus `@mention` text commands (and the `!` prefix only when `MESSAGE_CONTENT_INTENT=true`). The API source is in the `biggerhat_v3` repository (`routes/api_v1.php`, `app/Http/Resources/API/V1/TOS`).

## Commands

- `npm test` (node:test, no network), `npm run lint`, `npm start`, `npm run deploy` (register slash commands), `npm run update` (server: `deploy/forge.sh`), `npm run pm2:*`

## Architecture

- `index.js` — loads `commands/`, handles text (`MessageCreate`) and slash/autocomplete (`InteractionCreate`), per-user cooldowns, error messages. Replies never ping (`allowedMentions: { parse: [] }`).
- `commands/*.js` — one file per command, exporting `{ name, aliases, description, slash, execute(search, options, client) }`; `execute` returns an `EmbedBuilder`, a `multiResultEmbed` picker, or `null` (no results). Most are `lookup(endpoint, search, { line, build })`.
- `lib/lookup.js` — search, then one result (or an exact name match) -> `build(item)`, several -> paginated picker, none -> null.
- `lib/api.js` — API client: 5 min cache, shared in-flight requests, 8 s timeout, one retry for network errors and 5xx, `429` opens a block until `Retry-After`. The API allows 30 requests a minute per IP for the whole bot, so never add per-keystroke or looping calls. `imageUrl()` turns an API image path (`tos/assets/x.jpg`) into `{BASE_URL}/storage/...`.
- `lib/format.js` — `clean` (game symbols such as `{pulse}` or `{T}` -> words/suit emoji), `suits`, `clip` (Discord length limits), `actionStats`, `actionBlock`. Every API text goes through `clean`, and every embed field through `clip`: fields max 1024, descriptions 4096, 25 fields.
- `lib/autocomplete.js` — names downloaded once per endpoint and filtered locally.
- `docs/api-coverage.md` — which endpoints are used. Update it when you add a command or the API changes.

**List endpoints are complete here:** unlike the Malifaux API, the TOS list endpoints already include sides, actions, triggers, abilities and sculpts, so there is no second "detail" request.

Web pages: units link by the **sculpt** slug (`/tos/units/{sculpt slug}`; the API's unit slug 404s on the site), assets, stratagems, allegiances and allegiance cards by their own slug. Actions, abilities, triggers and rules have no page of their own, so they link to their list.

## Configuration

`.env` (see `.env.example`; `tests/deploy.test.js` fails if the README does not document each name): `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`, `MESSAGE_CONTENT_INTENT`, `COMMAND_PREFIX`, `API_BASE_URL`, `SUPERVISOR_PROGRAM`. `.env` is gitignored; never commit it.

No usage telemetry: Hat Golem sends heartbeats to the BiggerHat Bot Monitor, which tracks one bot, so this bot does not send any.

## Style

Tabs, single quotes, Stroustrup braces, trailing commas in multiline, no inline comments (see `eslint.config.js`).
