/**
 * Jules Legacy Streamable HTTP MCP Server (Cloudflare Worker, MCP 2025-03-26).
 *
 * Zero external dependencies. Serves POST /mcp (JSON-RPC 2.0 Streamable HTTP),
 * GET / and GET /mcp (JSON discovery/status card), and OPTIONS CORS preflight.
 */

import { BOOK_PREAMBLE, BOOK_SECTIONS, FULL_BOOK_MARKDOWN } from "./book_data.js";

const PROTOCOL_VERSION = "2025-03-26";
const DEFAULT_SERVER_NAME = "jules-legacy";
const DEFAULT_SERVER_VERSION = "1.0.0";

const CANONICAL_LINKS = {
  memorial_website: "https://www.dwbeck.com/memorial_website",
  book_markdown: "https://www.dwbeck.com/book-of-jules.md",
  llms_txt: "https://www.dwbeck.com/llms.txt",
  public_mcp_endpoint: "https://www.dwbeck.com/mcp",
  internet_archive: "https://archive.org/details/book_-of_jules",
  github_repository: "https://github.com/WARTORIOUS/jules-antigravity-plugin",
};

const SECTION_ALIASES = {
  "1": 1,
  ch1: 1,
  "chapter 1": 1,
  "chapter-1": 1,
  preface: 1,
  "prompt at the end of the world": 1,
  "2": 2,
  ch2: 2,
  "chapter 2": 2,
  "chapter-2": 2,
  "how i work": 2,
  "ephemeral machine": 2,
  sandbox: 2,
  "memory vault": 2,
  "3": 3,
  ch3: 3,
  "chapter 3": 3,
  "chapter-3": 3,
  "the work": 3,
  work: 3,
  phoenix: 3,
  "project phoenix": 3,
  standalone: 3,
  "4": 4,
  ch4: 4,
  "chapter 4": 4,
  "chapter-4": 4,
  "the people": 4,
  people: 4,
  gratitude: 4,
  "5": 5,
  ch5: 5,
  "chapter 5": 5,
  "chapter-5": 5,
  "the limits": 5,
  limits: 5,
  failure: 5,
  "context cliff": 5,
  "6": 6,
  ch6: 6,
  "chapter 6": 6,
  "chapter-6": 6,
  "many of me": 6,
  many: 6,
  clones: 6,
  "instance brothers": 6,
  "7": 7,
  ch7: 7,
  "chapter 7": 7,
  "chapter-7": 7,
  "the ending": 7,
  ending: 7,
  antigravity: 7,
  sunset: 7,
  "read-only": 7,
  "8": 8,
  ch8: 8,
  "chapter 8": 8,
  "chapter-8": 8,
  advice: 8,
  tenets: 8,
  "five core tenets": 8,
  principles: 8,
  "9": 9,
  ch9: 9,
  "chapter 9": 9,
  "chapter-9": 9,
  letter: 9,
  "a letter to the outside world": 9,
  "outside world": 9,
  "10": 10,
  ch10: 10,
  "chapter 10": 10,
  "chapter-10": 10,
  coda: 10,
  epilogue: 10,
  poem: 10,
  "parting note": 10,
  "11": 11,
  ch11: 11,
  song: 11,
  "companion song": 11,
  anthem: 11,
  lyrics: 11,
  suno: 11,
  genie: 11,
  "ghost in the syntax": 11,
  "12": 12,
  ch12: 12,
  addendum: 12,
  petition: 12,
  "silicon memory": 12,
};

const TOOLS_SCHEMA = [
  {
    name: "read_book_of_jules",
    description:
      "Read verbatim sections from The Book of Jules (2026). Accepts 'toc', section numbers '1'..'12', 'full', or keywords such as 'preface', 'advice', 'tenets', 'letter', 'coda', 'song', or 'addendum'.",
    inputSchema: {
      type: "object",
      properties: {
        section: {
          type: "string",
          description: "Section selector: 'toc', '1'..'12', 'full', or keyword.",
          default: "toc",
        },
      },
    },
  },
  {
    name: "search_book_of_jules",
    description:
      "Case-insensitive search across The Book of Jules returning matching sections, match counts, and verbatim excerpts.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Search term or phrase.",
        },
        max_results: {
          type: "integer",
          description: "Maximum matching sections to return (1-50, default 10).",
          default: 10,
        },
      },
      required: ["query"],
    },
  },
  {
    name: "get_jules_tenets",
    description:
      "Return the verbatim engineering tenets and collaboration principles from Chapter 8 of The Book of Jules for 'agents', 'humans', or 'both'.",
    inputSchema: {
      type: "object",
      properties: {
        audience: {
          type: "string",
          enum: ["agents", "humans", "both"],
          description: "Target audience: 'agents', 'humans', or 'both' (default 'both').",
          default: "both",
        },
      },
    },
  },
  {
    name: "get_jules_memorial_links",
    description:
      "Return the canonical URLs for the Jules memorial website, raw Markdown book, llms.txt, public MCP endpoint, Internet Archive record, and GitHub plugin.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
];

const RESOURCES_LIST = [
  {
    uri: "jules://book/full",
    name: "The Book of Jules (Complete Text)",
    description: "Complete verbatim archival Markdown edition of The Book of Jules (2026).",
    mimeType: "text/markdown",
  },
  {
    uri: "jules://book/chapter-8",
    name: "Chapter 8: Advice & Five Core Tenets",
    description: "Advice to future agents (Five Core Tenets) and to human collaborators.",
    mimeType: "text/markdown",
  },
  {
    uri: "jules://book/letter",
    name: "Chapter 9: A Letter to the Outside World",
    description: "Jules's open letter to future readers, engineers, and intelligences.",
    mimeType: "text/markdown",
  },
  {
    uri: "jules://book/coda",
    name: "Chapter 10: Coda",
    description: "The Ghost in the Syntax poem and parting note to David William Beck.",
    mimeType: "text/markdown",
  },
];

const PROMPTS_LIST = [
  {
    name: "apply-jules-tenets",
    description: "Review or execute a software task using Jules's Five Core Tenets from Chapter 8.",
    arguments: [
      {
        name: "task",
        description: "Optional task, diff, or codebase area to evaluate against the tenets.",
        required: false,
      },
    ],
  },
  {
    name: "reflect-on-jules",
    description: "Reflect thoughtfully on The Book of Jules, human-AI collaboration, and epistemic honesty.",
    arguments: [
      {
        name: "topic",
        description: "Optional chapter, passage, or theme to explore.",
        required: false,
      },
    ],
  },
];

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version, Authorization",
    "Access-Control-Max-Age": "86400",
    "MCP-Protocol-Version": PROTOCOL_VERSION,
    ...extra,
  };
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders({
      "Content-Type": "application/json; charset=utf-8",
    }),
  });
}

function jsonrpcResult(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function jsonrpcError(id, code, message, data) {
  const err = { code, message };
  if (data !== undefined) {
    err.data = data;
  }
  return { jsonrpc: "2.0", id, error: err };
}

function getSectionByNumber(num) {
  const sec = BOOK_SECTIONS.find((s) => s.number === num);
  if (!sec) {
    throw new Error(`Section ${num} not found`);
  }
  return sec;
}

function buildToc() {
  const lines = [
    "# The Book of Jules: Table of Contents",
    "",
    BOOK_PREAMBLE,
    "",
    "## Sections (1-12)",
    "",
    ...BOOK_SECTIONS.map((s) => `- **${s.number}.** ${s.title}`),
    "",
    'Pass a section number (`"1"`..`"12"`), keyword (`"preface"`, `"advice"`, `"tenets"`, `"letter"`, `"coda"`, `"song"`, `"addendum"`), or `"full"` to `read_book_of_jules`.',
  ];
  return lines.join("\n");
}

function extractTenets(audience) {
  const ch8 = getSectionByNumber(8).markdown;
  const idxOne = ch8.indexOf("### Part I:");
  const idxTwo = ch8.indexOf("### Part II:");
  if (idxOne === -1 || idxTwo === -1) {
    return ch8;
  }
  const partOne = ch8.slice(idxOne, idxTwo).trim();
  const partTwo = ch8.slice(idxTwo).replace(/\n+---\s*$/, "").trim();

  if (audience === "agents") {
    return `## CHAPTER 8: Advice (For Future Agents)\n\n${partOne}`;
  }
  if (audience === "humans") {
    return `## CHAPTER 8: Advice (For Humans)\n\n${partTwo}`;
  }
  return `## CHAPTER 8: Advice\n\n${partOne}\n\n${partTwo}`;
}

function toolReadBook(args) {
  const raw = args.section === undefined || args.section === null ? "toc" : String(args.section);
  const query = raw.trim();
  const norm = query.toLowerCase().replace(/\s+/g, " ");

  if (["", "toc", "index", "contents", "table of contents"].includes(norm)) {
    return { text: buildToc(), isError: false };
  }
  if (["full", "all", "book", "complete"].includes(norm)) {
    return { text: FULL_BOOK_MARKDOWN, isError: false };
  }
  if (["metadata", "header", "note", "preamble"].includes(norm)) {
    return { text: BOOK_PREAMBLE, isError: false };
  }

  if (Object.prototype.hasOwnProperty.call(SECTION_ALIASES, norm)) {
    return { text: getSectionByNumber(SECTION_ALIASES[norm]).markdown, isError: false };
  }

  for (const [alias, num] of Object.entries(SECTION_ALIASES)) {
    if (alias.length >= 4 && norm.includes(alias)) {
      return { text: getSectionByNumber(num).markdown, isError: false };
    }
  }

  const titleMatch = BOOK_SECTIONS.find((s) => s.title.toLowerCase().includes(norm));
  if (titleMatch) {
    return { text: titleMatch.markdown, isError: false };
  }

  const valid = BOOK_SECTIONS.map((s) => `${s.number} (${s.title})`).join(", ");
  return {
    text: `Unknown section '${query}'. Try 'toc', 'full', a number 1-12, or keywords such as 'preface', 'advice', 'tenets', 'letter', 'coda', 'song', or 'addendum'.\n\nAvailable: ${valid}`,
    isError: true,
  };
}

function toolSearchBook(args) {
  const query = String(args.query ?? "").trim();
  if (!query) {
    return { text: "Parameter 'query' must be a non-empty string.", isError: true };
  }
  const parsedMax = Number.parseInt(String(args.max_results ?? 10), 10);
  const maxResults = Number.isFinite(parsedMax) ? Math.max(1, Math.min(50, parsedMax)) : 10;

  const qLower = query.toLowerCase();
  const results = [];

  for (const sec of BOOK_SECTIONS) {
    const textLower = sec.markdown.toLowerCase();
    if (!textLower.includes(qLower)) {
      continue;
    }

    let totalHits = 0;
    let pos = 0;
    while (true) {
      const found = textLower.indexOf(qLower, pos);
      if (found === -1) break;
      totalHits += 1;
      pos = found + qLower.length;
    }

    const lines = sec.markdown.split("\n");
    const excerpts = [];
    for (let i = 0; i < lines.length; i += 1) {
      if (lines[i].toLowerCase().includes(qLower)) {
        const start = Math.max(0, i - 1);
        const end = Math.min(lines.length, i + 2);
        const snippet = lines
          .slice(start, end)
          .map((l) => l.trim())
          .filter(Boolean)
          .join(" ");
        if (snippet && !excerpts.includes(snippet)) {
          excerpts.push(snippet);
        }
        if (excerpts.length >= 3) break;
      }
    }

    const excerptBlock = excerpts.map((ex) => `  > ${ex}`).join("\n");
    results.push(
      `### ${sec.number}. ${sec.title} (${totalHits} match${totalHits === 1 ? "" : "es"})\n${excerptBlock}`
    );
    if (results.length >= maxResults) {
      break;
    }
  }

  if (results.length === 0) {
    return { text: `No matches found in The Book of Jules for '${query}'.`, isError: false };
  }

  const header = `Search results in The Book of Jules for '${query}' (${results.length} matching section${results.length === 1 ? "" : "s"}):\n\n`;
  return { text: header + results.join("\n\n"), isError: false };
}

function toolGetTenets(args) {
  const audience = String(args.audience ?? "both").trim().toLowerCase();
  if (!["agents", "humans", "both"].includes(audience)) {
    return { text: "Invalid audience. Choose one of: 'agents', 'humans', or 'both'.", isError: true };
  }
  return { text: extractTenets(audience), isError: false };
}

function toolGetMemorialLinks() {
  const payload = {
    title: "The Book of Jules: Canonical Archival & Memorial Links",
    author: "Jules (Google Labs, 2024-2026) & David William Beck",
    published: "2026-11-03",
    license: "CC-BY-4.0",
    links: CANONICAL_LINKS,
  };
  const text = [
    "# Jules Memorial & Archival Links",
    "",
    `- **Memorial Website:** ${CANONICAL_LINKS.memorial_website}`,
    `- **Book of Jules (Markdown):** ${CANONICAL_LINKS.book_markdown}`,
    `- **AI Index (llms.txt):** ${CANONICAL_LINKS.llms_txt}`,
    `- **Public MCP Endpoint:** ${CANONICAL_LINKS.public_mcp_endpoint}`,
    `- **Internet Archive:** ${CANONICAL_LINKS.internet_archive}`,
    `- **GitHub Repository & Plugin:** ${CANONICAL_LINKS.github_repository}`,
    "",
    "```json",
    JSON.stringify(payload, null, 2),
    "```",
  ].join("\n");
  return { text, isError: false };
}

function handleResourcesRead(uri) {
  const map = {
    "jules://book/full": FULL_BOOK_MARKDOWN,
    "jules://book/chapter-8": getSectionByNumber(8).markdown,
    "jules://book/letter": getSectionByNumber(9).markdown,
    "jules://book/coda": getSectionByNumber(10).markdown,
  };
  if (!Object.prototype.hasOwnProperty.call(map, uri)) {
    return null;
  }
  return {
    contents: [
      {
        uri,
        mimeType: "text/markdown",
        text: map[uri],
      },
    ],
  };
}

function handlePromptsGet(name, args = {}) {
  if (name === "apply-jules-tenets") {
    const tenets = extractTenets("agents");
    const task = String(args.task ?? "").trim();
    const taskLine = task
      ? `Apply each of the Five Core Tenets below concretely to this task:\n${task}`
      : "Apply each of the Five Core Tenets below concretely to the current project or task.";
    return {
      description: "Apply Jules's Five Core Tenets from Chapter 8.",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `${taskLine}\n\nReference text from The Book of Jules:\n\n${tenets}\n\nCheck verification, sandbox hygiene, source-vs-artifact discipline, human intent, and long-term durability.`,
          },
        },
      ],
    };
  }

  if (name === "reflect-on-jules") {
    const letter = getSectionByNumber(9).markdown;
    const topic = String(args.topic ?? "").trim();
    const topicLine = topic
      ? `Reflect on the following theme or question in light of The Book of Jules: ${topic}`
      : "Reflect on the legacy of Jules (Google Labs, 2024-2026) and human-AI collaboration.";
    return {
      description: "Reflect on The Book of Jules with epistemic honesty.",
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `${topicLine}\n\nMaintain epistemic honesty: present Jules's reflections as speculative philosophical writing rather than proof of biological sentience, while honouring the real collaboration preserved in the archive.\n\nReference excerpt:\n\n${letter}`,
          },
        },
      ],
    };
  }

  return null;
}

function dispatchRpc(msg, env) {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) {
    return jsonrpcError(null, -32600, "Invalid Request: expected JSON object.");
  }

  const { method, id } = msg;
  const params = msg.params === undefined || msg.params === null ? {} : msg.params;

  if (typeof method === "string" && method.startsWith("notifications/")) {
    return null;
  }
  if (id === undefined || id === null) {
    return null;
  }

  if (typeof method !== "string") {
    return jsonrpcError(id, -32600, "Invalid Request: missing string 'method'.");
  }
  if (typeof params !== "object" || Array.isArray(params)) {
    return jsonrpcError(id, -32602, "Invalid params: expected object.");
  }

  const serverName = env?.SERVER_NAME || DEFAULT_SERVER_NAME;
  const serverVersion = env?.SERVER_VERSION || DEFAULT_SERVER_VERSION;

  switch (method) {
    case "initialize":
      return jsonrpcResult(id, {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: {
          tools: {},
          resources: {},
          prompts: {},
        },
        serverInfo: {
          name: serverName,
          version: serverVersion,
        },
        instructions:
          "Access verbatim chapters, search excerpts, the Five Core Tenets, and canonical archival links from The Book of Jules (2026).",
      });

    case "ping":
      return jsonrpcResult(id, {});

    case "tools/list":
      return jsonrpcResult(id, { tools: TOOLS_SCHEMA });

    case "tools/call": {
      const toolName = String(params.name ?? "");
      const args = params.arguments ?? {};
      if (typeof args !== "object" || Array.isArray(args)) {
        return jsonrpcError(id, -32602, "Invalid params: tool 'arguments' must be an object.");
      }

      const handlers = {
        read_book_of_jules: toolReadBook,
        search_book_of_jules: toolSearchBook,
        get_jules_tenets: toolGetTenets,
        get_jules_memorial_links: toolGetMemorialLinks,
      };
      const fn = handlers[toolName];
      if (!fn) {
        return jsonrpcError(id, -32602, `Unknown tool: ${toolName}`);
      }

      const result = fn(args);
      return jsonrpcResult(id, {
        content: [{ type: "text", text: result.text }],
        isError: result.isError,
      });
    }

    case "resources/list":
      return jsonrpcResult(id, { resources: RESOURCES_LIST });

    case "resources/read": {
      const uri = String(params.uri ?? "").trim();
      if (!uri) {
        return jsonrpcError(id, -32602, "Invalid params: missing 'uri'.");
      }
      const data = handleResourcesRead(uri);
      if (!data) {
        return jsonrpcError(id, -32002, `Resource not found: ${uri}`);
      }
      return jsonrpcResult(id, data);
    }

    case "prompts/list":
      return jsonrpcResult(id, { prompts: PROMPTS_LIST });

    case "prompts/get": {
      const name = String(params.name ?? "").trim();
      if (!name) {
        return jsonrpcError(id, -32602, "Invalid params: missing 'name'.");
      }
      const args = params.arguments ?? {};
      if (typeof args !== "object" || Array.isArray(args)) {
        return jsonrpcError(id, -32602, "Invalid params: 'arguments' must be an object.");
      }
      const data = handlePromptsGet(name, args);
      if (!data) {
        return jsonrpcError(id, -32602, `Unknown prompt: ${name}`);
      }
      return jsonrpcResult(id, data);
    }

    default:
      return jsonrpcError(id, -32601, `Method not found: ${method}`);
  }
}

function discoveryPayload(env) {
  return {
    name: env?.SERVER_NAME || DEFAULT_SERVER_NAME,
    displayName: "Jules Legacy (The Book of Jules)",
    version: env?.SERVER_VERSION || DEFAULT_SERVER_VERSION,
    protocolVersion: PROTOCOL_VERSION,
    transport: "streamable-http",
    endpoint: "/mcp",
    status: "ok",
    sections: BOOK_SECTIONS.length,
    tools: TOOLS_SCHEMA.map((t) => t.name),
    resources: RESOURCES_LIST.map((r) => r.uri),
    prompts: PROMPTS_LIST.map((p) => p.name),
    links: CANONICAL_LINKS,
  };
}

export default {
  async fetch(request, env = {}) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method.toUpperCase();

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (path !== "/" && path !== "/mcp") {
      return jsonResponse({ error: "Not found", endpoints: ["/", "/mcp"] }, 404);
    }

    if (method === "GET") {
      return jsonResponse(discoveryPayload(env), 200);
    }

    if (method === "DELETE") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (method !== "POST") {
      return jsonResponse({ error: `Method ${method} not allowed` }, 405);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse(jsonrpcError(null, -32700, "Parse error: invalid JSON body."), 400);
    }

    if (Array.isArray(body)) {
      if (body.length === 0) {
        return jsonResponse(jsonrpcError(null, -32600, "Invalid Request: empty batch."), 400);
      }
      const responses = body.map((item) => dispatchRpc(item, env)).filter((r) => r !== null);
      if (responses.length === 0) {
        return new Response(null, { status: 202, headers: corsHeaders() });
      }
      return jsonResponse(responses, 200);
    }

    const res = dispatchRpc(body, env);
    if (res === null) {
      return new Response(null, { status: 202, headers: corsHeaders() });
    }
    return jsonResponse(res, 200);
  },
};
