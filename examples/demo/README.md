# Demo: MCP Config Audit

Run the safe and risky fixtures:

```bash
npm run build
node dist/cli.js examples/safe-mcp-config.json --json
node dist/cli.js examples/risky-mcp-config.json
```

The risky fixture reports shell execution, remote script execution, literal secrets, missing allowlists, and unsafe filesystem roots. Each finding includes a remediation recommendation.
