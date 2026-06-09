# mcp-shield

[中文说明](README.zh-CN.md)

Audit MCP client/server configuration before a tool is trusted by an agent.

`mcp-shield` is a dependency-light TypeScript CLI and SDK that reviews MCP JSON config for risky shell commands, remote script execution, literal secret environment variables, missing allowlists, and unsafe filesystem roots. It emits human-readable summaries, JSON reports, and SARIF 2.1.0 for security dashboards.

## Install

```bash
npm install -g mcp-shield
```

For local development:

```bash
npm install
npm run build
npm test
```

## CLI Usage

```bash
mcp-shield claude_desktop_config.json
mcp-shield cursor_mcp.json --json
mcp-shield mcp-config.json --sarif > mcp-shield.sarif
mcp-shield --version
```

Run the included examples:

```bash
mcp-shield examples/risky-mcp-config.json
mcp-shield examples/safe-mcp-config.json --json
```

More examples:

- [Real-world demo](examples/demo/README.md)
- [GitHub Action workflow](examples/github-actions/ci.yml)

Human output is concise by default:

```text
mcp-shield: 3 findings in cursor_mcp.json
[high] risky-shell-command desktopCommander at mcpServers.desktopCommander.command: Shell commands can hide arbitrary tool behavior.
  Fix: Replace shell entrypoints with a pinned executable and explicit arguments.
```

## SDK Usage

```ts
import { auditConfig, formatSarif, type McpConfig } from "mcp-shield";

const config: McpConfig = {
  mcpServers: {
    filesystem: {
      command: "node",
      args: ["./server.js", "--root", "./workspace"],
      env: {
        API_KEY: "${MCP_API_KEY}"
      },
      allowlist: {
        commands: ["node"],
        paths: ["./workspace"]
      }
    }
  },
  allowlist: ["filesystem"]
};

const report = auditConfig(config, { sourceName: "mcp.json" });
const sarif = formatSarif(report);
```

Each finding includes a `recommendation` field so JSON/SARIF consumers can show remediation text alongside the rule result.

## What It Flags

- Shell entrypoints such as `bash`, `sh`, `powershell`, `pwsh`, and `cmd`.
- Remote installer patterns such as `curl ... | sh` and PowerShell `Invoke-WebRequest ... | iex`.
- Literal secret values in env vars such as `OPENAI_API_KEY=sk-...`.
- MCP servers with no top-level or per-server allowlist.
- Broad filesystem roots such as `/` or drive roots.

## GitHub Repo Description

TypeScript CLI and SDK for auditing MCP config files for risky commands, exposed env secrets, missing allowlists, unsafe paths, and SARIF-ready findings.

## Resume Bullet

- Built `mcp-shield`, a Node 22 TypeScript security CLI/SDK that audits MCP tool configuration for command, env, allowlist, and filesystem risks with JSON and SARIF output.

## Roadmap

- Add MCP client-specific config discovery for common desktop apps.
- Support policy files for organization-wide allowlists.
- Publish GitHub Action examples for MCP config review.

## License

MIT
