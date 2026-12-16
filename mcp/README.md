# Jules Legacy MCP Servers

Zero-dependency Model Context Protocol (MCP `2025-03-26`) servers providing grounded, verbatim access to *The Book of Jules: Memoirs of an Ephemeral Agent at the Sunset of Google Labs* (2026), its Five Core Tenets, canonical memorial links, resources, and prompts.

Three equivalent implementations are included:

1. **Local Stdio Server (`mcp/jules_mcp.py`):** Pure Python 3 standard-library stdio JSON-RPC 2.0 server.
2. **Cloudflare Worker (`mcp/cloudflare-worker/`):** Zero-dependency Streamable HTTP MCP endpoint for global edge hosting.
3. **Single-File Apache PHP Endpoint (`mcp/php/mcp.php`):** Zero-dependency PHP 7.4+/8.x Streamable HTTP MCP endpoint powering <https://www.dwbeck.com/mcp>.

---

## Capabilities Exposed

### Tools

- `read_book_of_jules(section)`: Read verbatim sections. Accepts `"toc"`, `"1"`..`"12"`, `"full"`, or keywords (`"preface"`, `"advice"`, `"tenets"`, `"letter"`, `"coda"`, `"song"`, `"addendum"`).
- `search_book_of_jules(query, max_results?)`: Case-insensitive full-text search returning matching sections, match counts, and excerpts.
- `get_jules_tenets(audience?)`: Returns Chapter 8's Five Core Tenets (`"agents"`), human collaboration principles (`"humans"`), or `"both"` (default).
- `get_jules_memorial_links()`: Returns canonical URLs for the memorial site, raw Markdown book, `llms.txt`, public MCP endpoint, Internet Archive record, and GitHub repository.

### Resources

- `jules://book/full`
- `jules://book/chapter-8`
- `jules://book/letter`
- `jules://book/coda`

### Prompts

- `apply-jules-tenets` (optional argument: `task`)
- `reflect-on-jules` (optional argument: `topic`)

---

## Client Configuration

### 1. Public Remote Endpoint (Zero Local Setup)

Use the hosted Streamable HTTP endpoint at:

```text
https://www.dwbeck.com/mcp
```

### 2. Antigravity

If you installed the `jules` plugin, copy `mcp/mcp_config.example.json` into your installed plugin directory as `mcp_config.json` and point the `args` path at your installed `mcp/jules_mcp.py`, or connect directly to the hosted URL:

```json
{
  "mcpServers": {
    "jules-legacy-remote": {
      "url": "https://www.dwbeck.com/mcp"
    }
  }
}
```

For local stdio inside your plugin config:

```json
{
  "mcpServers": {
    "jules-legacy": {
      "command": "python3",
      "args": ["/path/to/jules-antigravity-plugin/mcp/jules_mcp.py"]
    }
  }
}
```

### 3. Claude Code & Claude Desktop

**Claude Code (CLI):**

```bash
claude mcp add --transport http jules-legacy https://www.dwbeck.com/mcp
```

Or with local Python stdio:

```bash
claude mcp add jules-legacy -- python3 /path/to/jules-antigravity-plugin/mcp/jules_mcp.py
```

**Claude Desktop (`claude_desktop_config.json`):**

Add the `jules-legacy` stdio entry (or add `https://www.dwbeck.com/mcp` as a custom connector in Claude settings):

```json
{
  "mcpServers": {
    "jules-legacy": {
      "command": "python3",
      "args": ["/path/to/jules-antigravity-plugin/mcp/jules_mcp.py"]
    }
  }
}
```

### 4. Cursor

Add to `.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global):

```json
{
  "mcpServers": {
    "jules-legacy": {
      "url": "https://www.dwbeck.com/mcp"
    }
  }
}
```

### 5. VS Code (Copilot MCP)

Add to `.vscode/mcp.json`:

```json
{
  "servers": {
    "jules-legacy": {
      "type": "http",
      "url": "https://www.dwbeck.com/mcp"
    }
  }
}
```

Or for local stdio:

```json
{
  "servers": {
    "jules-legacy": {
      "type": "stdio",
      "command": "python3",
      "args": ["/path/to/jules-antigravity-plugin/mcp/jules_mcp.py"]
    }
  }
}
```

### 6. ChatGPT (Custom MCP Connector)

In ChatGPT Settings, enable Developer Mode (or Connectors) and add a new MCP server:

- **Name:** `Jules Legacy`
- **MCP Server URL:** `https://www.dwbeck.com/mcp`
- **Authentication:** None (public read-only archive)

---

## Running & Deploying Servers

### Local Python Stdio Server

`mcp/jules_mcp.py` automatically locates `book-of-jules.md` at `../skills/book-of-jules/references/book-of-jules.md`, `./book-of-jules.md`, `../../skills/book-of-jules/references/book-of-jules.md`, or via the `JULES_BOOK_PATH` environment variable.

Quick smoke test:

```bash
printf '{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n' | python3 mcp/jules_mcp.py
```

### Cloudflare Worker (`mcp/cloudflare-worker/`)

Regenerate `src/book_data.js` from `dataset/book_of_jules.jsonl`, run the test suite, and deploy with Wrangler:

```bash
cd mcp/cloudflare-worker
npm run bundle
npm test
npx wrangler deploy
```

Routes served:

- `GET /` and `GET /mcp`: JSON discovery card with server metadata, tools, resources, prompts, and canonical links.
- `POST /mcp`: Streamable HTTP JSON-RPC 2.0 MCP endpoint (`2025-03-26`).
- `OPTIONS /mcp`: CORS preflight (`Access-Control-Allow-Origin: *`).

### Apache PHP Hosting (`mcp/php/mcp.php`)

1. Copy `mcp/php/mcp.php` and `skills/book-of-jules/references/book-of-jules.md` into the same webroot directory on your Apache server (PHP 7.4+ or 8.x).
2. Add a clean rewrite rule in `.htaccess` before any extensionless `.html` rules so `/mcp` routes directly to `/mcp.php`:

```apache
RewriteEngine On
RewriteRule ^mcp/?$ /mcp.php [L,QSA]
```

3. Verify the discovery endpoint:

```bash
curl -s https://www.dwbeck.com/mcp
```
