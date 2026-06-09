export type Severity = "low" | "medium" | "high";

export interface McpServerConfig {
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  allowlist?: {
    commands?: string[];
    paths?: string[];
  };
}

export interface McpConfig {
  mcpServers?: Record<string, McpServerConfig>;
  allowlist?: string[];
}

export interface Finding {
  ruleId: string;
  title: string;
  severity: Severity;
  serverName: string;
  location: string;
  evidence: string;
  message: string;
  recommendation: string;
}

export interface AuditReport {
  sourceName: string;
  summary: Record<Severity, number> & { total: number };
  findings: Finding[];
}

export interface AuditOptions {
  sourceName?: string;
}

export function auditConfig(config: McpConfig, options: AuditOptions = {}): AuditReport {
  const findings: Finding[] = [];
  const servers = config.mcpServers ?? {};

  for (const [serverName, server] of Object.entries(servers)) {
    findings.push(...auditServer(config, serverName, server));
  }

  return {
    sourceName: options.sourceName ?? "mcp-config.json",
    summary: summarize(findings),
    findings,
  };
}

export function formatSummary(report: AuditReport): string {
  const lines = [`mcp-shield: ${report.summary.total} findings in ${report.sourceName}`];

  for (const finding of report.findings) {
    lines.push(
      `[${finding.severity}] ${finding.ruleId} ${finding.serverName} at ${finding.location}: ${finding.message}`,
    );
    lines.push(`  Fix: ${finding.recommendation}`);
  }

  return lines.join("\n");
}

export function formatJson(report: AuditReport): string {
  return JSON.stringify(report, null, 2);
}

export function formatSarif(report: AuditReport): string {
  const uniqueRules = [...new Map(report.findings.map((finding) => [finding.ruleId, finding])).values()];

  return JSON.stringify(
    {
      version: "2.1.0",
      runs: [
        {
          tool: {
            driver: {
              name: "mcp-shield",
              informationUri: "https://github.com/mcp-shield/mcp-shield",
              rules: uniqueRules.map((finding) => ({
                id: finding.ruleId,
                name: finding.title,
                shortDescription: { text: finding.message },
                help: { text: finding.recommendation },
              })),
            },
          },
          results: report.findings.map((finding) => ({
            ruleId: finding.ruleId,
            level: sarifLevel(finding.severity),
            message: { text: finding.message },
            locations: [
              {
                physicalLocation: {
                  artifactLocation: { uri: report.sourceName },
                  region: { startLine: 1, startColumn: 1 },
                },
              },
            ],
          })),
        },
      ],
    },
    null,
    2,
  );
}

function auditServer(config: McpConfig, serverName: string, server: McpServerConfig): Finding[] {
  const findings: Finding[] = [];
  const command = server.command ?? "";
  const args = server.args ?? [];
  const commandLine = [command, ...args].join(" ");

  if (isRiskyShell(command)) {
    findings.push(
      finding(
        "risky-shell-command",
        "Risky shell command",
        "high",
        serverName,
        `mcpServers.${serverName}.command`,
        command,
        "Shell commands can hide arbitrary tool behavior.",
      ),
    );
  }

  if (/(curl|wget|Invoke-WebRequest|iwr)\b/i.test(commandLine) && /(\|\s*(sh|bash|iex)|install\.sh|\.ps1)/i.test(commandLine)) {
    findings.push(
      finding(
        "remote-script-execution",
        "Remote script execution",
        "high",
        serverName,
        `mcpServers.${serverName}.args`,
        commandLine,
        "Remote installer scripts should not run without review.",
      ),
    );
  }

  for (const [key, value] of Object.entries(server.env ?? {})) {
    if (isSecretKey(key) && !isReference(value)) {
      findings.push(
        finding(
          "literal-secret-env",
          "Literal secret environment value",
          "high",
          serverName,
          `mcpServers.${serverName}.env.${key}`,
          `${key}=${redact(value)}`,
          "Secret-looking environment variables should reference the host environment.",
        ),
      );
    }
  }

  if (!config.allowlist?.includes(serverName) && !server.allowlist) {
    findings.push(
      finding(
        "missing-allowlist",
        "Missing allowlist",
        "medium",
        serverName,
        `mcpServers.${serverName}`,
        serverName,
        "Server has no explicit command/path allowlist.",
      ),
    );
  }

  const unsafePath = findUnsafePath(args);
  if (unsafePath) {
    findings.push(
      finding(
        "unsafe-filesystem-path",
        "Unsafe filesystem path",
        "low",
        serverName,
        `mcpServers.${serverName}.args`,
        unsafePath,
        "Filesystem roots should be scoped to a project directory.",
      ),
    );
  }

  return findings;
}

function finding(
  ruleId: string,
  title: string,
  severity: Severity,
  serverName: string,
  location: string,
  evidence: string,
  message: string,
): Finding {
  return {
    ruleId,
    title,
    severity,
    serverName,
    location,
    evidence,
    message,
    recommendation: recommendationFor(ruleId),
  };
}

function summarize(findings: Finding[]): AuditReport["summary"] {
  return {
    high: findings.filter((finding) => finding.severity === "high").length,
    medium: findings.filter((finding) => finding.severity === "medium").length,
    low: findings.filter((finding) => finding.severity === "low").length,
    total: findings.length,
  };
}

function isRiskyShell(command: string): boolean {
  return /^(bash|sh|zsh|powershell(?:\.exe)?|pwsh|cmd(?:\.exe)?)$/i.test(command.trim());
}

function isSecretKey(key: string): boolean {
  return /(api[_-]?key|token|secret|password|credential)/i.test(key);
}

function isReference(value: string): boolean {
  return /^\$\{[A-Z0-9_]+\}$/i.test(value.trim()) || /^%[A-Z0-9_]+%$/i.test(value.trim());
}

function findUnsafePath(args: string[]): string | undefined {
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index];
    if ((value === "--root" || value === "--path" || value === "--workspace") && args[index + 1]) {
      const candidate = args[index + 1];
      if (candidate === "/" || /^[A-Z]:\\?$/i.test(candidate ?? "")) {
        return candidate;
      }
    }
  }

  return undefined;
}

function redact(value: string): string {
  if (value.length <= 8) return "****";
  return `${value.slice(0, 4)}...${value.slice(-4)}`;
}

function sarifLevel(severity: Severity): "error" | "warning" | "note" {
  const levels: Record<Severity, "error" | "warning" | "note"> = {
    high: "error",
    medium: "warning",
    low: "note",
  };

  return levels[severity];
}

function recommendationFor(ruleId: string): string {
  const recommendations: Record<string, string> = {
    "literal-secret-env": "Reference host environment variables instead of storing literal secrets in MCP config.",
    "missing-allowlist": "Add an explicit server allowlist and scoped command/path allowlist before enabling this tool.",
    "remote-script-execution": "Pin and review installer scripts before execution; avoid curl-or-wget pipes in tool config.",
    "risky-shell-command": "Replace shell entrypoints with a pinned executable and explicit arguments.",
    "unsafe-filesystem-path": "Scope filesystem roots to the project workspace instead of a drive or system root.",
  };

  return recommendations[ruleId] ?? "Review this finding before trusting the MCP server.";
}
