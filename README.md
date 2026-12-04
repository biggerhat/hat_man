# The Hat Man

A Discord bot that looks up [The Other Side](https://biggerhat.net/tos) rules and unit info from the
[BiggerHat.net](https://biggerhat.net) API. It answers slash commands, and also `@mention` commands in chat. It is the sibling of [Hat Golem](https://github.com/biggerhat/hat_golem), which does the
same for Malifaux, and is built the same way.

```
/unit Dokkaebi            @The Hat Man unit Dokkaebi
```

## Commands

| Command | Aliases | What it does |
|---|---|---|
| `unit` | | A unit's combined card image (both sides). A unit with no image falls back to text: scrip cost, allegiances and rules, and each side's stats, abilities, actions and triggers |
| `asset` | | An asset's card image (text fallback: scrip cost, disable/scrap counts, allegiances and abilities) |
| `stratagem` | `strat` | A stratagem's card image (text fallback: tactical cost, effect and who it belongs to) |
| `action`, `ability`, `trigger` | | An action with its triggers, an ability, a trigger and its timing |
| `rule` | `sur` | A special unit rule (Commander, Titan, Fireteam...) |
| `allegiance`, `card` | `allegiancecard` | An allegiance, or an allegiance card's image (text fallback: its abilities) |
| `help`, `ping`, `botstats` | | Command list, latency, server count |

Where a card image exists (units, assets, stratagems, allegiance cards) the answer is just the title and the image. Results with several matches are a paginated list. Each user has a short cooldown (3 s) between commands, and API responses are
cached in memory for 5 minutes. Game symbols in rules text (`{pulse}`, `{T}`) are shown as words and suit emoji, because Discord
has no icons for them.

### Rate limits

The BiggerHat API allows 30 requests a minute per IP, shared by everyone using the bot. Autocomplete is therefore answered from a
locally cached list of names (no API call per keystroke), identical concurrent lookups share one request, and a `429` pauses all
API calls until `Retry-After` passes, with a clear message to the user. Details and the endpoint list are in
[docs/api-coverage.md](docs/api-coverage.md).

The bot never pings anyone: replies use `allowedMentions: { parse: [] }`.

## Requirements

- Node.js 22 or newer
- A Discord application and bot token ([Discord developer portal](https://discord.com/developers/applications))

## Setup

```bash
git clone https://github.com/biggerhat/hat_man.git
cd hat_man
npm ci
cp .env.example .env      # then fill in the values below
npm run deploy            # register the slash commands with Discord (run again when commands change)
npm start
```

For production, see [Deploying on Laravel Forge](#deploying-on-laravel-forge) below. [pm2](https://pm2.keymetrics.io/) also works: `npm run pm2:start`, `pm2:restart`, `pm2:logs`.

### Inviting the bot

In the developer portal choose **OAuth2 > URL Generator**, tick the scopes `bot` and `applications.commands`, and the permissions
**View Channels**, **Send Messages**, **Send Messages in Threads**, **Embed Links** and **Read Message History**. No privileged
intents are needed.

The official invite link (permission value `274877991936`):

```
https://discord.com/oauth2/authorize?client_id=1578402353307062413&permissions=274877991936&integration_type=0&scope=bot+applications.commands
```

### Configuration

Set these in `.env` (never commit it; `.env.example` lists the names only).

| Variable | Required | Purpose |
|---|---|---|
| `DISCORD_TOKEN` | yes | Bot token |
| `DISCORD_CLIENT_ID` | for `npm run deploy` | Application (client) ID |
| `API_BASE_URL` | no | BiggerHat base URL (default `https://biggerhat.net`) |
| `DISCORD_GUILD_ID` | no | Register slash commands to this one server (they appear instantly) instead of globally (which can take a while). Leave it unset in production |
| `SUPERVISOR_PROGRAM` | server only | The Forge process name (`daemon-<id>`) that `npm run update` restarts |

## Deploying on Laravel Forge

The bot only makes outbound connections, so it needs no domain, port or SSL, and it keeps no state, so there is nothing to back up: everything on the server comes from git, never from FTP. Use a background process (Forge runs it under Supervisor), not pm2: one process manager per machine.

1. On the server, check `node -v` (22 or newer), then clone the repo to `/home/forge/hat_man`. The repository is public, so no deploy key is needed.
2. Create `/home/forge/hat_man/.env` from `.env.example` with at least `DISCORD_TOKEN` and `DISCORD_CLIENT_ID`.
3. Run once by hand: `npm ci --omit=dev && npm run deploy`.
4. **Processes tab > Add background process**: name `hat_man`, command `node index.js`, working directory `/home/forge/hat_man`, user `forge`, 1 process. Forge names the Supervisor program `daemon-<id>`; note the id.
5. **Tell the script which process to restart:** add `SUPERVISOR_PROGRAM=daemon-<id>` to `.env` (`sudo supervisorctl status` lists the id).
6. **Updating:** from `/home/forge/hat_man` run `npm run update`. It pulls `main`, installs, checks that every command loads, re-registers the slash commands, restarts the process and shows the last log lines. It stops at the first error, so a failed step never restarts the bot onto half-updated code.

## Development

```bash
npm run lint
npm test        # Node's built-in test runner; no network needed (fetch is mocked)
```

Add a command by creating `commands/<name>.js` that exports `{ name, aliases, description, slash, execute(search, options, client) }`;
it is loaded automatically. Most lookups are a few lines on top of `lib/lookup.js`. Set `noQuery: true` if it takes no search term, `ephemeral: true` for private replies, and
`autocompleteEndpoint` to enable autocomplete. Add it to `commands/help.js` (a test fails if you forget), then run `npm run deploy`.
See `CLAUDE.md` for the architecture notes and code style (tabs, single quotes, Stroustrup braces).

CI (`.github/workflows/ci.yml`) runs lint, the tests (which include a syntax check of the deploy script), and a check that every command module loads.

## Contributing and security

Pull requests and issues are welcome. All changes go through a pull request with a passing CI run and an owner review.
To report a vulnerability, **do not open a public issue**: see [SECURITY.md](SECURITY.md).

## License

[ISC](LICENSE)
