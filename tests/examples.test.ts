import { readFile } from "node:fs/promises";
import { describe, expect, test } from "vitest";
import { auditConfig, type McpConfig } from "../src/index.js";

describe("examples", () => {
  test("ships risky and safe MCP config examples", async () => {
    const risky = JSON.parse(await readFile("examples/risky-mcp-config.json", "utf8")) as McpConfig;
    const safe = JSON.parse(await readFile("examples/safe-mcp-config.json", "utf8")) as McpConfig;

    expect(auditConfig(risky, { sourceName: "risky-mcp-config.json" }).summary.total).toBeGreaterThan(0);
    expect(auditConfig(safe, { sourceName: "safe-mcp-config.json" }).summary.total).toBe(0);
  });
});
