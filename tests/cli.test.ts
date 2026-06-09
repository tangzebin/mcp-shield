import { afterEach, describe, expect, test, vi } from "vitest";
import { runCli } from "../src/cli.js";

describe("runCli", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test("prints the package version", async () => {
    const output: string[] = [];
    vi.spyOn(console, "log").mockImplementation((value) => {
      output.push(String(value));
    });

    const exitCode = await runCli(["--version"]);

    expect(exitCode).toBe(0);
    expect(output).toEqual(["0.1.0"]);
  });
});
