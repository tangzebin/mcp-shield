# mcp-shield 中文说明

[English README](README.md)

`mcp-shield` 是一个用于审计 MCP 配置的 TypeScript CLI/SDK。它在 AI Agent 信任某个 MCP 工具之前，检查配置中是否存在高风险命令、远程脚本执行、明文密钥、缺失 allowlist 或过宽的文件系统路径。

## 安装

```bash
npm install -g mcp-shield
```

本地开发：

```bash
npm install
npm run build
npm test
```

## 使用方式

```bash
mcp-shield examples/risky-mcp-config.json
mcp-shield examples/safe-mcp-config.json --json
mcp-shield mcp-config.json --sarif > mcp-shield.sarif
```

## 检查内容

- `bash`、`powershell`、`cmd` 等可隐藏任意行为的 shell 入口。
- `curl | sh`、PowerShell `Invoke-WebRequest | iex` 等远程脚本执行。
- 配置中直接写入的 API Key、Token、Secret。
- 缺少明确 allowlist 的 MCP server。
- `/` 或 Windows 盘符根目录等过宽文件系统路径。

每个 finding 都带有修复建议，并支持 JSON 与 SARIF 输出。

更多示例：

- [真实 Demo](examples/demo/README.md)
- [GitHub Action 示例](examples/github-actions/ci.yml)
