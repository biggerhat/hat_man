# API coverage

The bot reads the public BiggerHat v1 TOS API (`https://biggerhat.net/api/v1/tos`). Every command uses the list endpoint with `?search=`, which already returns the nested data, and autocomplete downloads the same endpoint's names once.

| Command | Endpoint |
|---|---|
| `/unit` | `units` |
| `/asset` | `assets` |
| `/stratagem` | `stratagems` |
| `/action` | `actions` |
| `/ability` | `abilities` |
| `/trigger` | `triggers` |
| `/rule` | `special-unit-rules` |
| `/allegiance` | `allegiances` |
| `/card` | `allegiance-cards` |

## Not used yet

- `operations`, `deployments` and `packages`: the endpoints exist but returned no records when the bot was written. Add commands when there is data.
- `companies` and `garrisons` (public builds by share code): none were public when the bot was written, so the response could not be checked. A `/company` command like Hat Golem's `/crewbuild` would fit.
- The unit `lore_text`, the sculpt back and combination images, and the `show` endpoints (`/units/{slug}` etc.), which the list responses make unnecessary.
