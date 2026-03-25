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
