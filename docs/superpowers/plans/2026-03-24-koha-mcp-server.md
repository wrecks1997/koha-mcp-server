# Koha MCP Server Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a TypeScript MCP server that searches the GBS library catalog (Koha) and checks book availability.

**Architecture:** Stdio MCP server using `@modelcontextprotocol/sdk` with two tools (`search_books`, `check_availability`). Connects to Koha REST API v1 via HTTP Basic Auth. Credentials from environment variables.

**Tech Stack:** TypeScript, `@modelcontextprotocol/sdk` v1.27.x, `zod`, Node.js

**Spec:** `docs/superpowers/specs/2026-03-24-koha-mcp-server-design.md`

---

## File Structure

```
~/projects/koha-mcp-server/
├── src/
│   ├── index.ts          # MCP server entry, tool registration
│   ├── koha-client.ts    # Koha REST API client
│   └── types.ts          # TypeScript interfaces
├── tests/
│   ├── koha-client.test.ts
│   └── index.test.ts
├── SKILL.md
├── package.json
├── tsconfig.json
├── .env.example
├── .gitignore
└── README.md
```

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `.gitignore`
- Create: `.env.example`

- [ ] **Step 1: Initialize package.json**

```bash
cd ~/projects/koha-mcp-server
npm init -y
```

Then update `package.json`:

```json
{
  "name": "koha-mcp-server",
  "version": "1.0.0",
  "description": "MCP server for searching the GBS library catalog (Koha)",
  "type": "module",
  "main": "dist/index.js",
  "scripts": {
    "build": "tsc",
    "start": "node dist/index.js",
    "dev": "tsx src/index.ts",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "license": "MIT"
}
```

- [ ] **Step 2: Install dependencies**

```bash
cd ~/projects/koha-mcp-server
npm install @modelcontextprotocol/sdk zod
npm install -D typescript @types/node tsx vitest
```

- [ ] **Step 3: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "Node16",
    "moduleResolution": "Node16",
    "outDir": "dist",
    "rootDir": "src",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "declaration": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist", "tests"]
}
```

- [ ] **Step 4: Create .gitignore**

```
node_modules/
dist/
.env
```

- [ ] **Step 5: Create .env.example**

```
KOHA_BASE_URL=https://staff.gbsc.bywatersolutions.com
KOHA_USERNAME=
KOHA_PASSWORD=
```

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json tsconfig.json .gitignore .env.example
git commit -m "chore: scaffold project with TypeScript and MCP SDK"
```

---

### Task 2: TypeScript Types

**Files:**
- Create: `src/types.ts`

- [ ] **Step 1: Create types.ts**

Define interfaces matching the Koha REST API responses we observed:

```typescript
// src/types.ts

/** Response from GET /api/v1/biblios */
export interface KohaBiblio {
  biblio_id: number;
  title: string | null;
  author: string | null;
  isbn: string | null;
  issn: string | null;
  publication_year: string | null;
  copyright_date: number | null;
  item_type: string | null;
  publisher: string | null;
  subtitle: string | null;
  abstract: string | null;
  notes: string | null;
  pages: string | null;
  series_title: string | null;
}

/** Response from GET /api/v1/biblios/{id}/items */
export interface KohaItem {
  item_id: number;
  biblio_id: number;
  callnumber: string | null;
  location: string | null;
  home_library_id: string | null;
  holding_library_id: string | null;
  checked_out_date: string | null;
  lost_status: number;
  not_for_loan_status: number;
  withdrawn: number;
  damaged_status: number;
  item_type_id: string | null;
  copy_number: string | null;
}

/** Simplified book result returned by search_books tool */
export interface BookResult {
  biblio_id: number;
  title: string;
  author: string;
  isbn: string;
  publication_year: string;
  item_type: string;
  publisher: string;
}

/** Item availability status */
export type ItemStatus = "Available" | "Checked Out" | "Lost" | "Not for Loan" | "Withdrawn" | "Damaged";

/** Simplified item result returned by check_availability tool */
export interface ItemResult {
  callnumber: string;
  location: string;
  library: string;
  status: ItemStatus;
}

/** Response from check_availability tool */
export interface AvailabilityResult {
  biblio_id: number;
  title: string;
  author: string;
  total_items: number;
  available: number;
  checked_out: number;
  items: ItemResult[];
}
```

- [ ] **Step 2: Commit**

```bash
git add src/types.ts
git commit -m "feat: add TypeScript interfaces for Koha API responses"
```

---

### Task 3: Koha API Client

**Files:**
- Create: `src/koha-client.ts`
- Create: `tests/koha-client.test.ts`

- [ ] **Step 1: Write failing tests for KohaClient**

Create `tests/koha-client.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import { KohaClient } from "../src/koha-client.js";

// Mock global fetch
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

describe("KohaClient", () => {
  let client: KohaClient;

  beforeEach(() => {
    vi.clearAllMocks();
    client = new KohaClient(
      "https://staff.example.com",
      "testuser",
      "testpass"
    );
  });

  describe("searchBooks", () => {
    it("searches by title using like query", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve([
            {
              biblio_id: 1,
              title: "Systematic Theology",
              author: "Grudem, Wayne.",
              isbn: "978-0310286707",
              copyright_date: 1994,
              item_type: "BK",
              publisher: "Zondervan,",
            },
          ]),
      });

      const results = await client.searchBooks("Systematic Theology", "title", 10);

      expect(mockFetch).toHaveBeenCalledOnce();
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain("/api/v1/biblios");
      expect(url).toContain("_per_page=10");
      expect(results).toHaveLength(1);
      expect(results[0].title).toBe("Systematic Theology");
      expect(results[0].biblio_id).toBe(1);
    });

    it("searches by isbn using exact match", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve([
            {
              biblio_id: 2,
              title: "Some Book",
              author: null,
              isbn: "978-1234567890",
              copyright_date: null,
              item_type: "BK",
              publisher: null,
            },
          ]),
      });

      const results = await client.searchBooks("978-1234567890", "isbn", 10);

      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain("isbn");
      expect(results).toHaveLength(1);
    });

    it("searches by keyword across title, author, and subject", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([]),
      });

      await client.searchBooks("theology", "keyword", 5);

      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain("_per_page=5");
    });

    it("throws on auth failure", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
      });

      await expect(
        client.searchBooks("test", "title", 10)
      ).rejects.toThrow("Koha authentication failed");
    });

    it("throws on network error", async () => {
      mockFetch.mockRejectedValueOnce(new TypeError("fetch failed"));

      await expect(
        client.searchBooks("test", "title", 10)
      ).rejects.toThrow("Cannot reach Koha server");
    });
  });

  describe("getItems", () => {
    it("returns items for a biblio_id", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve([
            {
              item_id: 100,
              biblio_id: 1,
              callnumber: "BT 75 .G78",
              location: null,
              home_library_id: "FLX",
              holding_library_id: "FLX",
              checked_out_date: null,
              lost_status: 0,
              not_for_loan_status: 0,
              withdrawn: 0,
              damaged_status: 0,
              item_type_id: "BK",
              copy_number: null,
            },
          ]),
      });

      const items = await client.getItems(1);

      expect(mockFetch).toHaveBeenCalledOnce();
      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain("/api/v1/biblios/1/items");
      expect(items).toHaveLength(1);
      expect(items[0].callnumber).toBe("BT 75 .G78");
    });
  });

  describe("getBiblio", () => {
    it("returns biblio details", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            biblio_id: 1,
            title: "Systematic Theology",
            author: "Grudem, Wayne.",
          }),
      });

      const biblio = await client.getBiblio(1);

      const url = mockFetch.mock.calls[0][0] as string;
      expect(url).toContain("/api/v1/biblios/1");
      expect(biblio.title).toBe("Systematic Theology");
    });
  });

  describe("auth header", () => {
    it("sends Basic auth header", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve([]),
      });

      await client.searchBooks("test", "title", 10);

      const headers = mockFetch.mock.calls[0][1]?.headers as Record<string, string>;
      const expected = "Basic " + Buffer.from("testuser:testpass").toString("base64");
      expect(headers["Authorization"]).toBe(expected);
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
cd ~/projects/koha-mcp-server
npx vitest run tests/koha-client.test.ts
```

Expected: FAIL — `Cannot find module '../src/koha-client.js'`

- [ ] **Step 3: Implement KohaClient**

Create `src/koha-client.ts`:

```typescript
import type {
  KohaBiblio,
  KohaItem,
  BookResult,
} from "./types.js";

type SearchType = "title" | "author" | "isbn" | "subject" | "keyword";

export class KohaClient {
  private baseUrl: string;
  private authHeader: string;

  constructor(baseUrl: string, username: string, password: string) {
    this.baseUrl = baseUrl.replace(/\/+$/, "");
    this.authHeader =
      "Basic " + Buffer.from(`${username}:${password}`).toString("base64");
  }

  private async request<T>(path: string): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        headers: {
          Authorization: this.authHeader,
          Accept: "application/json",
        },
      });
    } catch (err) {
      throw new Error(`Cannot reach Koha server at ${this.baseUrl}`);
    }

    if (response.status === 401 || response.status === 403) {
      throw new Error(
        "Koha authentication failed. Check KOHA_USERNAME and KOHA_PASSWORD."
      );
    }

    if (!response.ok) {
      throw new Error(
        `Koha API error: ${response.status} ${response.statusText}`
      );
    }

    return response.json() as Promise<T>;
  }

  private buildSearchQuery(query: string, searchType: SearchType): string {
    const encoded = query.replace(/"/g, '\\"');

    switch (searchType) {
      case "title":
        return JSON.stringify({ title: { like: `%${encoded}%` } });
      case "author":
        return JSON.stringify({ author: { like: `%${encoded}%` } });
      case "isbn":
        return JSON.stringify({ isbn: encoded });
      case "subject":
        return JSON.stringify({ "biblioitem.agerestriction": { like: `%${encoded}%` } });
      case "keyword":
      default:
        return JSON.stringify({
          "-or": [
            { title: { like: `%${encoded}%` } },
            { author: { like: `%${encoded}%` } },
          ],
        });
    }
  }

  async searchBooks(
    query: string,
    searchType: SearchType,
    limit: number
  ): Promise<BookResult[]> {
    const q = this.buildSearchQuery(query, searchType);
    const path = `/api/v1/biblios?q=${encodeURIComponent(q)}&_per_page=${limit}`;
    const biblios = await this.request<KohaBiblio[]>(path);

    return biblios.map((b) => ({
      biblio_id: b.biblio_id,
      title: b.title ?? "Unknown",
      author: b.author ?? "Unknown",
      isbn: b.isbn ?? "",
      publication_year: b.publication_year ?? String(b.copyright_date ?? ""),
      item_type: b.item_type ?? "",
      publisher: b.publisher ?? "",
    }));
  }

  async getItems(biblioId: number): Promise<KohaItem[]> {
    return this.request<KohaItem[]>(`/api/v1/biblios/${biblioId}/items`);
  }

  async getBiblio(biblioId: number): Promise<KohaBiblio> {
    return this.request<KohaBiblio>(`/api/v1/biblios/${biblioId}`);
  }
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd ~/projects/koha-mcp-server
npx vitest run tests/koha-client.test.ts
```

Expected: All tests PASS

- [ ] **Step 5: Commit**

```bash
git add src/koha-client.ts tests/koha-client.test.ts
git commit -m "feat: add Koha REST API client with search and item retrieval"
```

---

### Task 4: MCP Server Entry Point

**Files:**
- Create: `src/index.ts`
- Create: `tests/index.test.ts`

- [ ] **Step 1: Write failing tests for tool registration**

Create `tests/index.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";

describe("MCP Server", () => {
  it("fails to start with missing KOHA_BASE_URL", async () => {
    const original = process.env.KOHA_BASE_URL;
    delete process.env.KOHA_BASE_URL;
    delete process.env.KOHA_USERNAME;
    delete process.env.KOHA_PASSWORD;

    // Dynamically import to test startup validation
    await expect(async () => {
      const mod = await import("../src/index.js?t=" + Date.now());
    }).rejects.toThrow();

    process.env.KOHA_BASE_URL = original;
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

```bash
cd ~/projects/koha-mcp-server
npx vitest run tests/index.test.ts
```

Expected: FAIL — module not found

- [ ] **Step 3: Implement MCP server**

Create `src/index.ts`:

```typescript
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { KohaClient } from "./koha-client.js";
import type { ItemStatus, AvailabilityResult, ItemResult } from "./types.js";

// Validate required env vars
const baseUrl = process.env.KOHA_BASE_URL;
const username = process.env.KOHA_USERNAME;
const password = process.env.KOHA_PASSWORD;

if (!baseUrl || !username || !password) {
  const missing = [
    !baseUrl && "KOHA_BASE_URL",
    !username && "KOHA_USERNAME",
    !password && "KOHA_PASSWORD",
  ].filter(Boolean);
  throw new Error(
    `Missing required environment variables: ${missing.join(", ")}`
  );
}

const koha = new KohaClient(baseUrl, username, password);

const server = new McpServer(
  { name: "koha-library", version: "1.0.0" },
  {
    instructions:
      "Search the GBS library catalog. Use search_books to find books, then check_availability to see if they are on the shelf. Always show the call number so the user can locate the book.",
  }
);

function deriveStatus(item: {
  checked_out_date: string | null;
  lost_status: number;
  not_for_loan_status: number;
  withdrawn: number;
  damaged_status: number;
}): ItemStatus {
  if (item.withdrawn !== 0) return "Withdrawn";
  if (item.lost_status !== 0) return "Lost";
  if (item.damaged_status !== 0) return "Damaged";
  if (item.not_for_loan_status !== 0) return "Not for Loan";
  if (item.checked_out_date !== null) return "Checked Out";
  return "Available";
}

server.registerTool(
  "search_books",
  {
    description:
      "Search the GBS library catalog by title, author, ISBN, subject, or keyword. Returns matching books with biblio_id for use with check_availability.",
    inputSchema: {
      query: z.string().describe("Search term (title, author, ISBN, subject, or keyword)"),
      search_type: z
        .enum(["title", "author", "isbn", "subject", "keyword"])
        .default("keyword")
        .describe("Type of search to perform"),
      limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .default(10)
        .describe("Maximum number of results to return"),
    },
    annotations: { readOnlyHint: true },
  },
  async ({ query, search_type, limit }) => {
    const results = await koha.searchBooks(query, search_type, limit);

    if (results.length === 0) {
      return {
        content: [
          {
            type: "text" as const,
            text: `No books found matching '${query}'.`,
          },
        ],
      };
    }

    return {
      content: [
        { type: "text" as const, text: JSON.stringify(results, null, 2) },
      ],
    };
  }
);

server.registerTool(
  "check_availability",
  {
    description:
      "Check the availability of a specific book by its biblio_id. Returns item-level details including call number, location, and whether each copy is available or checked out.",
    inputSchema: {
      biblio_id: z
        .number()
        .int()
        .describe("The biblio_id from search_books results"),
    },
    annotations: { readOnlyHint: true },
  },
  async ({ biblio_id }) => {
    const [biblio, items] = await Promise.all([
      koha.getBiblio(biblio_id),
      koha.getItems(biblio_id),
    ]);

    const itemResults: ItemResult[] = items.map((item) => ({
      callnumber: item.callnumber ?? "No call number",
      location: item.location ?? "Unknown",
      library: item.home_library_id ?? "Unknown",
      status: deriveStatus(item),
    }));

    const result: AvailabilityResult = {
      biblio_id,
      title: biblio.title ?? "Unknown",
      author: biblio.author ?? "Unknown",
      total_items: items.length,
      available: itemResults.filter((i) => i.status === "Available").length,
      checked_out: itemResults.filter((i) => i.status === "Checked Out").length,
      items: itemResults,
    };

    return {
      content: [
        { type: "text" as const, text: JSON.stringify(result, null, 2) },
      ],
    };
  }
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Failed to start Koha MCP server:", err);
  process.exit(1);
});
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
cd ~/projects/koha-mcp-server
npx vitest run
```

Expected: All tests PASS

- [ ] **Step 5: Build TypeScript**

```bash
cd ~/projects/koha-mcp-server
npm run build
```

Expected: Compiles to `dist/` without errors

- [ ] **Step 6: Commit**

```bash
git add src/index.ts tests/index.test.ts
git commit -m "feat: add MCP server with search_books and check_availability tools"
```

---

### Task 5: SKILL.md and README

**Files:**
- Create: `SKILL.md`
- Create: `README.md`

- [ ] **Step 1: Create SKILL.md**

```markdown
---
name: koha-library
description: Search the GBS library catalog and check book availability. Use when the user asks about library books, whether the library has a specific title, or wants to check if a book is available.
---

# Koha Library Search

Search the GBS Flexon Library catalog powered by Koha.

## Tools

### search_books
Search by title, author, ISBN, subject, or keyword.

### check_availability
Check if a specific book (by biblio_id) is on the shelf or checked out.

## Usage Pattern

1. Use `search_books` to find matching books
2. Use `check_availability` on results to get shelf status and call numbers
3. Present results as a table: title, author, call number, status (Available/Checked Out/Lost/etc.)
4. If no results, suggest trying a broader keyword search or alternate spelling

## Examples

User: "Do we have Systematic Theology by Grudem?"
→ search_books(query="Systematic Theology", search_type="title")
→ check_availability(biblio_id=<result>)
→ Present: title, author, call number, available/checked out

User: "Search for books about holiness"
→ search_books(query="holiness", search_type="keyword")
→ Present list with biblio_id, title, author
```

- [ ] **Step 2: Create README.md**

```markdown
# Koha MCP Server

An MCP server for searching the GBS Flexon Library catalog (Koha) and checking book availability.

## Setup

1. Clone and install:

```bash
git clone https://github.com/wrecks1997/koha-mcp-server.git
cd koha-mcp-server
npm install
npm run build
```

2. Copy `.env.example` to `.env` and fill in credentials:

```bash
cp .env.example .env
```

3. Add to Claude Code settings (`~/.claude/settings.json`):

```json
{
  "mcpServers": {
    "koha-library": {
      "command": "node",
      "args": ["/path/to/koha-mcp-server/dist/index.js"],
      "env": {
        "KOHA_BASE_URL": "https://staff.gbsc.bywatersolutions.com",
        "KOHA_USERNAME": "your-username",
        "KOHA_PASSWORD": "your-password"
      }
    }
  }
}
```

## Tools

### search_books

Search the catalog by title, author, ISBN, subject, or keyword.

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| query | string | yes | — | Search term |
| search_type | enum | no | keyword | title, author, isbn, subject, keyword |
| limit | number | no | 10 | Max results (1-50) |

### check_availability

Check item-level availability for a book.

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| biblio_id | number | yes | Biblio ID from search results |

## Development

```bash
npm run dev      # Run with tsx (hot reload)
npm test         # Run tests
npm run build    # Compile TypeScript
```
```

- [ ] **Step 3: Commit**

```bash
git add SKILL.md README.md
git commit -m "docs: add SKILL.md and README with setup instructions"
```

---

### Task 6: Final Build and Push

**Files:** None new — verification only

- [ ] **Step 1: Full test run**

```bash
cd ~/projects/koha-mcp-server
npx vitest run
```

Expected: All tests PASS

- [ ] **Step 2: Clean build**

```bash
cd ~/projects/koha-mcp-server
rm -rf dist && npm run build
```

Expected: Compiles without errors

- [ ] **Step 3: Push to GitHub**

```bash
cd ~/projects/koha-mcp-server
git push origin main
```
