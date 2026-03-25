# Koha Library MCP Server — Design Spec

**Date:** 2026-03-24
**Status:** Approved

## Purpose

An MCP server that lets Claude search the GBS library catalog (Koha) and check book availability via the Koha REST API.

## Architecture

TypeScript MCP server using `@modelcontextprotocol/sdk`, communicating over stdio. Claude launches it as a child process.

```
Claude Code <-> stdio <-> koha-mcp-server <-> HTTPS (Basic Auth) <-> Koha REST API v1
```

**Target:** Koha 25.05.08 at `staff.gbsc.bywatersolutions.com`

## Project Structure

```
~/projects/koha-mcp-server/
├── src/
│   ├── index.ts          # MCP server entry point, tool registration
│   ├── koha-client.ts    # Koha API client (search, get items)
│   └── types.ts          # TypeScript interfaces for Koha responses
├── SKILL.md              # Skill file for Claude
├── package.json
├── tsconfig.json
├── .env.example          # KOHA_BASE_URL, KOHA_USERNAME, KOHA_PASSWORD
├── .gitignore
└── README.md
```

## Authentication

HTTP Basic Auth using credentials from environment variables:

- `KOHA_BASE_URL` — staff interface URL (e.g., `https://staff.gbsc.bywatersolutions.com`)
- `KOHA_USERNAME` — Koha staff account username
- `KOHA_PASSWORD` — Koha staff account password

Loaded from `.env` in development, passed via `settings.json` env block in production.

## MCP Tools

### `search_books`

Search the library catalog by title, author, ISBN, subject, or keyword.

**Parameters:**

| Param | Type | Required | Default | Description |
|-------|------|----------|---------|-------------|
| `query` | string | yes | — | Search term |
| `search_type` | enum | no | `keyword` | One of: `title`, `author`, `isbn`, `subject`, `keyword` |
| `limit` | number | no | 10 | Max results to return |

**Behavior:**

- `keyword` searches across title + author + subject
- `title`, `author`, `subject` use Koha's `q={"field":{"like":"%term%"}}` syntax
- `isbn` does an exact match on the `isbn` field
- Returns array of: `{biblio_id, title, author, isbn, publication_year, item_type, publisher}`

**API endpoint:** `GET /api/v1/biblios?q={...}&_per_page={limit}`

### `check_availability`

Check item-level availability for a specific book.

**Parameters:**

| Param | Type | Required | Description |
|-------|------|----------|-------------|
| `biblio_id` | number | yes | The biblio ID from search results |

**Behavior:**

- Calls `GET /api/v1/biblios/{id}/items`
- Derives item status from: `checked_out_date` (null = available), `lost_status`, `not_for_loan_status`, `withdrawn`
- Returns: `{title, author, total_items, available, checked_out, items: [{callnumber, location, library, status}]}`

**API endpoint:** `GET /api/v1/biblios/{biblio_id}/items` (plus `GET /api/v1/biblios/{biblio_id}` for title/author)

## SKILL.md

Guides Claude on when and how to use the tools:

- "Do we have [book]?" triggers `search_books` then `check_availability` on matches
- Results presented as a clean table: title, author, call number, status
- If no results, suggest alternate search terms
- Always show call number so user can locate the book on the shelf

## Claude settings.json

```json
{
  "mcpServers": {
    "koha-library": {
      "command": "node",
      "args": ["/Users/curtisepp1/projects/koha-mcp-server/dist/index.js"],
      "env": {
        "KOHA_BASE_URL": "https://staff.gbsc.bywatersolutions.com",
        "KOHA_USERNAME": "",
        "KOHA_PASSWORD": ""
      }
    }
  }
}
```

## Error Handling

- **Auth failure (401/403):** "Koha authentication failed. Check KOHA_USERNAME and KOHA_PASSWORD."
- **Network error:** "Cannot reach Koha server at {KOHA_BASE_URL}."
- **No results:** "No books found matching '{query}'." (not an error)
- **Missing env vars:** Fail at startup with message indicating which vars are missing.

No retries, no caching.

## Decisions

- Staff interface only (OPAC returns 403 for API calls, different domain)
- Basic Auth chosen over OAuth2 (simpler, already enabled in Koha system preferences)
- Two focused tools rather than one generic tool — search and availability are distinct operations
- Stdio transport (standard MCP pattern, matches existing servers in user's config)
