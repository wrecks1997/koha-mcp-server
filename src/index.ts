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
