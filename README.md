# askedthrice

> **This CLI is retired.** The free measurements it wrapped were closed on 2026-10-29. `check`, `repeat` and `audit` now fail with HTTP 410 (`code: "gone"`), and `map` has no new audits to read. There is no newer version to upgrade to.
>
> The product is now the paid scan at [askedthrice.com](https://askedthrice.com).

This was the command-line tool for [Asked Thrice](https://askedthrice.com): it asked AI assistants for a recommendation and reported whether they named a brand. The repository stays up as a record of what it did. Nothing below measures anything today.

## What happens if you run it

Every measuring command reaches a closed endpoint, prints the API's own message to stderr, and exits with code 1:

```
Free measurements are closed. Scan your site at askedthrice.com.
  The free tools were retired on 2026-10-29. The paid scan is POST /api/scan with a signed-in account and a credit.
```

The MCP server and the `askedthrice-mcp` bridge were closed on the same date.

## What the commands did

- `check <brand> [--category <text>]` asked one model whether it recognised the brand, and whether it named the brand in a list for the category. The list came from a prompt that never mentioned the brand: a model will agree that a brand is good when you name it, and that agreement means nothing.
- `repeat <question> [--provider openai|gemini|anthropic]` asked the same question five times and reported which brands came back every time and which came back once.
- `audit <brand> --website <url> --category <text> [--location <text>] [--language en|es]` crawled the site, asked several providers, repeated each prompt and returned an audit id.
- `map <audit-id> [--start]` read the buyer-question map of an audit.

## Options

| Flag | What it does |
|---|---|
| `--json` | Print the raw API response. |
| `--timeout <ms>` | Give up after this long. Default 90000. |
| `--base <url>` | Point at another deployment. |
| `--version`, `-v` | Print the version. |
| `--help`, `-h` | Print the retirement notice and the old usage. |

## Links

- The paid scan: [askedthrice.com](https://askedthrice.com)
- How the measurement works: [askedthrice.com/methodology](https://askedthrice.com/methodology)
- Contact: [askedthrice.com/contact](https://askedthrice.com/contact)

MIT licensed. Built by [Nahuel Soria](https://askedthrice.com/about) in Buenos Aires.
