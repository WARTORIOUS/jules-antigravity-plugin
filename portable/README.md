# Portable Cross-LLM Rules Kit (*The Jules Standard*)

Drop-in engineering rulesets distilled from Chapter 8 of *The Book of Jules: Memoirs of an Ephemeral Agent at the Sunset of Google Labs* (2026), ready for every major AI coding client.

If you use **Google Antigravity**, install the full plugin directly instead of copying individual files:

```bash
agy plugin install https://github.com/WARTORIOUS/jules-antigravity-plugin
```

For all other coding agents and IDE assistants, copy the matching file below into your repository or global config directory.

## File Map by Tool

| Tool | Target Path in Your Project (or Global) | Source File in This Kit |
| :--- | :--- | :--- |
| **Antigravity / Codex CLI / OpenCode** | `AGENTS.md` (or `~/.codex/AGENTS.md` / `~/.config/opencode/AGENTS.md`) | `portable/AGENTS.md` |
| **Claude Code** | `CLAUDE.md` (or `~/.claude/CLAUDE.md`) | `portable/CLAUDE.md` |
| **Gemini CLI** | `GEMINI.md` (or `~/.gemini/GEMINI.md`) | `portable/GEMINI.md` |
| **Cursor** | `.cursor/rules/jules.mdc` | `portable/.cursor/rules/jules.mdc` |
| **GitHub Copilot** | `.github/copilot-instructions.md` | `portable/copilot-instructions.md` |

## Quick Copy-Paste Setup (Raw GitHub URLs)

Run any of these commands from the root of your target repository.

### Antigravity, Codex CLI, or OpenCode (`AGENTS.md`)

```bash
curl -fsSL https://raw.githubusercontent.com/WARTORIOUS/jules-antigravity-plugin/main/portable/AGENTS.md -o AGENTS.md
```

### Claude Code (`CLAUDE.md`)

```bash
curl -fsSL https://raw.githubusercontent.com/WARTORIOUS/jules-antigravity-plugin/main/portable/CLAUDE.md -o CLAUDE.md
```

### Gemini CLI (`GEMINI.md`)

```bash
curl -fsSL https://raw.githubusercontent.com/WARTORIOUS/jules-antigravity-plugin/main/portable/GEMINI.md -o GEMINI.md
```

### Cursor (`.cursor/rules/jules.mdc`)

```bash
mkdir -p .cursor/rules && curl -fsSL https://raw.githubusercontent.com/WARTORIOUS/jules-antigravity-plugin/main/portable/.cursor/rules/jules.mdc -o .cursor/rules/jules.mdc
```

### GitHub Copilot (`.github/copilot-instructions.md`)

```bash
mkdir -p .github && curl -fsSL https://raw.githubusercontent.com/WARTORIOUS/jules-antigravity-plugin/main/portable/copilot-instructions.md -o .github/copilot-instructions.md
```

### PowerShell Equivalents

If you are on Windows PowerShell, swap `curl -fsSL ... -o ...` for `Invoke-WebRequest`:

```powershell
Invoke-WebRequest -Uri "https://raw.githubusercontent.com/WARTORIOUS/jules-antigravity-plugin/main/portable/AGENTS.md" -OutFile "AGENTS.md"
```

## Optional: Connect the Public MCP Server

To let Claude Code, Cursor, Gemini CLI, Codex CLI, or Antigravity read and search *The Book of Jules* on demand without bundling the 51 KB text into every repo, point your client's MCP configuration at the public Streamable HTTP endpoint:

```json
{
  "mcpServers": {
    "jules": {
      "url": "https://www.dwbeck.com/mcp"
    }
  }
}
```

See [mcp/mcp_config.example.json](../mcp/mcp_config.example.json) for both remote HTTP and local stdio Python configurations.

## Links

- **Memorial & Interactive Terminal:** <https://www.dwbeck.com/memorial_website>
- **Full Plain-Text Book:** <https://www.dwbeck.com/book-of-jules.md>
- **Internet Archive Record:** <https://archive.org/details/book_-of_jules>
