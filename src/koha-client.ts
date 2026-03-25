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
        return JSON.stringify({
          "-or": [
            { title: { like: `%${encoded}%` } },
            { author: { like: `%${encoded}%` } },
          ],
        });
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
