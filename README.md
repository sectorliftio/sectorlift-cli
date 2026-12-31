# SectorLift CLI

The official command-line interface for [SectorLift](https://sectorlift.io), which provides operations support, sales coaching, and AI agent teams. Read public information about SectorLift's services, AI agents, process, blog, and ways to get in touch.

No account or API key is required. Every command is read-only: the CLI does not book calls, submit forms, or send messages. Requires Node.js 18 or later and has no runtime dependencies.

## Install and run

Run a command without installing:

```sh
npx sectorlift info
```

Install globally:

```sh
npm install -g sectorlift
sectorlift --help
```

## Commands

| Command | Description |
| --- | --- |
| `sectorlift info` | Show an overview of SectorLift and links to its public API |
| `sectorlift services [service]` | List services (alias: `offers`) |
| `sectorlift agents [agent]` | List AI agents and their responsibilities (alias: `team`) |
| `sectorlift how-it-works` | Show engagement options, process, and control levels |
| `sectorlift booking` | Get the strategy call booking link |
| `sectorlift audit` | Show Business Audit and self-service assessment information |
| `sectorlift blog` | List published blog articles, newest first |
| `sectorlift faqs [query ...]` | List or filter frequently asked questions |
| `sectorlift search <query ...>` | Search pages, FAQs, and blog articles |
| `sectorlift page <path-or-url>` | Read a public SectorLift page as Markdown |
| `sectorlift contact` | Show contact information |
| `sectorlift ask <query ...>` | Search public content using the NLWeb endpoint |

Pricing is not published through the public API. Use `sectorlift booking` to get the link for a strategy call.

## Examples

```sh
sectorlift services
sectorlift services customer-support
sectorlift agents atlas
sectorlift agents --availability core --json
sectorlift how-it-works
sectorlift blog --limit 5
sectorlift blog --category "Operator-Led AI Teams" --all --json
sectorlift faqs "existing tools"
sectorlift search sales coaching --limit 3
sectorlift page /how-we-work
sectorlift contact
sectorlift booking --json
```

## Options

| Option | Description |
| --- | --- |
| `--json` | Print the result as JSON |
| `--base-url <url>` | Use another host serving the same API; defaults to `https://sectorlift.io` |
| `-h`, `--help` | Show help |
| `-v`, `--version` | Show the CLI version |
| `--limit <n>` | Limit results for services, agents, blog, FAQs, search, and ask |
| `--cursor <cursor>` | Read the next page of services, agents, blog, or FAQs |
| `--all` | Fetch every page of services, agents, blog, or FAQs |

Run `sectorlift <command> --help` to see a command's filters and accepted values. Options can use either `--limit 5` or `--limit=5`, and global options can appear before or after the command. Use `--` before arguments that begin with a hyphen, for example `sectorlift search -- --example`.

With `--all`, the JSON output combines all items. The `pagination.limit` field remains the page size.

`--base-url` accepts the root URL of a compatible host and also accepts a trailing `/api/v1`:

```sh
sectorlift services --base-url http://localhost:3000 --json
```

## Errors and exit codes

Results go to standard output. Errors go to standard error; with `--json`, errors are also written as JSON.

- `0`: success
- `1`: network error, timeout, HTTP error, or invalid API response
- `2`: invalid command or arguments

Requests time out after 15 seconds.

## Documentation

- [SectorLift](https://sectorlift.io)
- [SectorLift API documentation](https://sectorlift.io/developers)
- [OpenAPI specification](https://sectorlift.io/openapi.json)
- [Public API documentation repository](https://github.com/sectorliftio/sectorlift-agent-api)

## Development

```sh
npm test          # Run tests with mocked API responses
npm run test:live # Run read-only checks against https://sectorlift.io
npm pack --dry-run
```

## License

[MIT](LICENSE) © 2026 SectorLift
