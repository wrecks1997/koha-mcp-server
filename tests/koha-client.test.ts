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
      expect(url).toContain("-or");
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
