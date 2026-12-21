# DataForSEO CLI

Check who ranks for a search, inspect the page that ranks and see the cost of each request. `seo` prints tables for people and keeps JSON on stdout for scripts.

[Offline example](examples/fixture.mjs) · [Command implementations](src/commands) · [How I use this in a search workflow](https://starkslab.com/notes/ai-developer-tools-seo-cli-workflow)

## Try a search without an account

Use Node.js 20 or newer. From a terminal, run the following commands.

```sh
git clone https://github.com/fedewedreamlabsio/dataforseo-cli.git
cd dataforseo-cli
npm ci
npm run build
npm run demo
```

The demo uses a synthetic response for **robot arm**. It filters out a sponsored result, prints two organic results and reports a cost of zero. It reads no credentials and makes no API requests.

| Position | Title | URL | Description |
| --- | --- | --- | --- |
| 1 | Print an arm | `https://example.org/arm` | Parts and assembly |
| 2 | Choose a servo | `https://example.org/servo` | Torque and load |

Use `node bin/seo.js --help` to browse the commands. Run `npm link` after building if you want the shorter `seo` command used below.

## Run a live query

Live queries require a [DataForSEO](https://dataforseo.com/) API account and can incur charges. **`--cost` reports the cost after the request.** It does not impose a spending limit. Larger [search depths](https://docs.dataforseo.com/v3/serp/google/organic/live/advanced/) can cost more.

Set `DATAFORSEO_AUTH` to the base64 encoding of your API login, a colon and the API password. This Bash example keeps the password out of your command history.

```bash
read -r -p 'API login: ' api_login
read -r -s -p 'API password: ' api_password
printf '\n'
export DATAFORSEO_AUTH="$(printf '%s:%s' "$api_login" "$api_password" | base64 | tr -d '\r\n')"
unset api_login api_password
```

On macOS, if the variable is absent, the CLI looks in Keychain for the same encoded value under the service `dataforseo-api` and account `dataforseo`. Treat the encoded value as a password. Run `unset DATAFORSEO_AUTH` to clear it from your shell.

```sh
seo serp "robot arm" --device mobile --limit 10 --cost
seo serp "robot arm" --device mobile --json --cost > results.json
```

Each line makes a separate request. The second saves the raw response, including non-organic items. Cost and errors go to stderr, so the file stays valid JSON on success.

## Pick a question

| Question | Command |
| --- | --- |
| How often do people search for this? | `seo keywords "robot arm"` |
| Which related queries could I answer? | `seo keywords suggest "robot arm" --limit 10` |
| What ranks on desktop? | `seo serp "robot arm" --device desktop` |
| How many sites link here? | `seo backlinks example.org` |
| Which pages link here? | `seo backlinks list example.org --limit 10` |
| Is the page missing a title or H1? | `seo audit https://example.org --checks no_title,no_h1_tag` |
| What does this domain rank for? | `seo rank example.org --limit 10` |
| Who competes for the same searches? | `seo competitors example.org --limit 10` |

Search commands default to location code `2840` and language `en`. Use `--help` on a subcommand to inspect its flags. For [page audits](https://docs.dataforseo.com/v3/on_page/instant_pages/), `--checks` filters the displayed response fields locally.

## Develop and package

```sh
npm run check
npm test
npm pack
```

The tests use synthetic HTTP responses and cover the eight command paths, error handling and costs. The tarball contains compiled JavaScript. You can install it into a clean project with `npm install --omit=dev /path/to/package.tgz`.

Independent client. [MIT license](LICENSE)
