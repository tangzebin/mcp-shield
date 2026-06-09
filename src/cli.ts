#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { auditConfig, formatJson, formatSarif, formatSummary, type McpConfig } from "./index.js";

const VERSION = "0.1.0";

export async function runCli(argv = process.argv.slice(2)): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      help: { type: "boolean", short: "h" },
      json: { type: "boolean", short: "j" },
      sarif: { type: "boolean" },
      version: { type: "boolean", short: "v" },
    },
  });

  if (values.version) {
    console.log(VERSION);
    return 0;
  }

  if (values.help) {
    console.log(helpText());
    return 0;
  }

  const [configPath] = positionals;
  if (!configPath) {
    console.error("Usage: mcp-shield <mcp-config.json> [--json|--sarif]");
    return 2;
  }

  const config = JSON.parse(await readFile(configPath, "utf8")) as McpConfig;
  const report = auditConfig(config, { sourceName: configPath });

  if (values.sarif) {
    console.log(formatSarif(report));
  } else if (values.json) {
    console.log(formatJson(report));
  } else {
    console.log(formatSummary(report));
  }

  return report.summary.high > 0 ? 1 : 0;
}

function helpText(): string {
  return [
    "mcp-shield",
    "",
    "Audit MCP config files for risky commands and exposed secrets.",
    "",
    "Usage:",
    "  mcp-shield <mcp-config.json> [--json|--sarif]",
    "",
    "Options:",
    "  -j, --json   Print JSON report",
    "      --sarif  Print SARIF 2.1.0 report",
    "  -v, --version  Print version",
    "  -h, --help   Show this help",
  ].join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runCli()
    .then((code) => {
      process.exitCode = code;
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`mcp-shield: ${message}`);
      process.exitCode = 2;
    });
}
