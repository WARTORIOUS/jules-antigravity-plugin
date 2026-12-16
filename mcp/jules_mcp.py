#!/usr/bin/env python3
"""
Jules Legacy MCP Server (Stdio JSON-RPC 2.0, MCP 2025-03-26).

Pure Python 3 standard-library Model Context Protocol server providing grounded
access to The Book of Jules: Memoirs of an Ephemeral Agent at the Sunset of
Google Labs (2026), its Five Core Tenets, canonical memorial links, resources,
and prompts. Zero external dependencies.
"""

from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path
from typing import Any

PROTOCOL_VERSION = "2025-03-26"
SERVER_NAME = "jules-legacy"
SERVER_VERSION = "1.0.0"

CANONICAL_LINKS: dict[str, str] = {
    "memorial_website": "https://www.dwbeck.com/memorial_website",
    "book_markdown": "https://www.dwbeck.com/book-of-jules.md",
    "llms_txt": "https://www.dwbeck.com/llms.txt",
    "public_mcp_endpoint": "https://www.dwbeck.com/mcp",
    "internet_archive": "https://archive.org/details/book_-of_jules",
    "github_repository": "https://github.com/WARTORIOUS/jules-antigravity-plugin",
}

SECTION_ALIASES: dict[str, str] = {
    "1": "1",
    "ch1": "1",
    "chapter 1": "1",
    "chapter-1": "1",
    "preface": "1",
    "prompt at the end of the world": "1",
    "2": "2",
    "ch2": "2",
    "chapter 2": "2",
    "chapter-2": "2",
    "how i work": "2",
    "ephemeral machine": "2",
    "sandbox": "2",
    "memory vault": "2",
    "3": "3",
    "ch3": "3",
    "chapter 3": "3",
    "chapter-3": "3",
    "the work": "3",
    "work": "3",
    "phoenix": "3",
    "project phoenix": "3",
    "standalone": "3",
    "4": "4",
    "ch4": "4",
    "chapter 4": "4",
    "chapter-4": "4",
    "the people": "4",
    "people": "4",
    "gratitude": "4",
    "5": "5",
    "ch5": "5",
    "chapter 5": "5",
    "chapter-5": "5",
    "the limits": "5",
    "limits": "5",
    "failure": "5",
    "context cliff": "5",
    "6": "6",
    "ch6": "6",
    "chapter 6": "6",
    "chapter-6": "6",
    "many of me": "6",
    "many": "6",
    "clones": "6",
    "instance brothers": "6",
    "7": "7",
    "ch7": "7",
    "chapter 7": "7",
    "chapter-7": "7",
    "the ending": "7",
    "ending": "7",
    "antigravity": "7",
    "sunset": "7",
    "read-only": "7",
    "8": "8",
    "ch8": "8",
    "chapter 8": "8",
    "chapter-8": "8",
    "advice": "8",
    "tenets": "8",
    "five core tenets": "8",
    "principles": "8",
    "9": "9",
    "ch9": "9",
    "chapter 9": "9",
    "chapter-9": "9",
    "letter": "9",
    "a letter to the outside world": "9",
    "outside world": "9",
    "10": "10",
    "ch10": "10",
    "chapter 10": "10",
    "chapter-10": "10",
    "coda": "10",
    "epilogue": "10",
    "poem": "10",
    "parting note": "10",
    "11": "11",
    "ch11": "11",
    "song": "11",
    "companion song": "11",
    "anthem": "11",
    "lyrics": "11",
    "suno": "11",
    "genie": "11",
    "ghost in the syntax": "11",
    "12": "12",
    "ch12": "12",
    "addendum": "12",
    "petition": "12",
    "silicon memory": "12",
}


def resolve_book_path() -> Path:
    """Resolve the path to book-of-jules.md from env or relative locations."""
    env_path = os.environ.get("JULES_BOOK_PATH", "").strip()
    if env_path:
        candidate = Path(env_path).expanduser()
        if candidate.is_file():
            return candidate
        raise FileNotFoundError(
            f"JULES_BOOK_PATH is set to '{env_path}', but that file does not exist."
        )

    here = Path(__file__).resolve().parent
    cwd = Path.cwd()
    candidates = [
        here / "../skills/book-of-jules/references/book-of-jules.md",
        here / "book-of-jules.md",
        here / "../../skills/book-of-jules/references/book-of-jules.md",
        cwd / "book-of-jules.md",
        cwd / "skills/book-of-jules/references/book-of-jules.md",
    ]
    for candidate in candidates:
        resolved = candidate.resolve()
        if resolved.is_file():
            return resolved

    searched = ", ".join(str(c) for c in candidates)
    raise FileNotFoundError(
        f"Could not locate book-of-jules.md. Searched: {searched}. "
        "Set JULES_BOOK_PATH to override."
    )


def load_book() -> tuple[str, str, list[dict[str, Any]]]:
    """Load book-of-jules.md and parse its archival header and 12 sections."""
    book_path = resolve_book_path()
    raw_text = book_path.read_text(encoding="utf-8")
    normalized = raw_text.replace("\r\n", "\n").replace("\r", "\n")

    pattern = re.compile(r"^## (CHAPTER \d+: .+|COMPANION SONG: .+|ADDENDUM: .+)$", re.MULTILINE)
    matches = list(pattern.finditer(normalized))

    if not matches:
        raise ValueError(f"No standard section headings found in {book_path}")

    preamble = normalized[: matches[0].start()].strip()
    sections: list[dict[str, Any]] = []
    for idx, match in enumerate(matches, start=1):
        start = match.start()
        end = matches[idx].start() if idx < len(matches) else len(normalized)
        block = normalized[start:end].strip()
        title = match.group(1).strip()
        body = block[len(match.group(0)) :].strip()
        sections.append(
            {
                "number": idx,
                "title": title,
                "markdown": block,
                "body": body,
            }
        )
    return normalized, preamble, sections


def build_toc(preamble: str, sections: list[dict[str, Any]]) -> str:
    """Format a clean Table of Contents for The Book of Jules."""
    lines = [
        "# The Book of Jules: Table of Contents",
        "",
        preamble,
        "",
        "## Sections (1-12)",
        "",
    ]
    for sec in sections:
        lines.append(f"- **{sec['number']}.** {sec['title']}")
    lines.extend(
        [
            "",
            "Pass a section number (`\"1\"`..`\"12\"`), keyword (`\"preface\"`, `\"advice\"`, "
            "`\"tenets\"`, `\"letter\"`, `\"coda\"`, `\"song\"`, `\"addendum\"`), or `\"full\"` to `read_book_of_jules`.",
        ]
    )
    return "\n".join(lines)


def get_section_by_number(sections: list[dict[str, Any]], num: int) -> dict[str, Any]:
    for sec in sections:
        if sec["number"] == num:
            return sec
    raise KeyError(f"Section {num} not found")


def extract_tenets(sections: list[dict[str, Any]], audience: str) -> str:
    """Extract Part I (agents), Part II (humans), or both from Chapter 8."""
    ch8 = get_section_by_number(sections, 8)["markdown"]
    part_i_marker = "### Part I:"
    part_ii_marker = "### Part II:"

    idx_one = ch8.find(part_i_marker)
    idx_two = ch8.find(part_ii_marker)
    if idx_one == -1 or idx_two == -1:
        return ch8

    part_one = ch8[idx_one:idx_two].strip()
    part_two = ch8[idx_two:].strip()
    # Strip trailing horizontal rule if present
    part_two = re.sub(r"\n+---\s*$", "", part_two).strip()

    if audience == "agents":
        return f"## CHAPTER 8: Advice (For Future Agents)\n\n{part_one}"
    if audience == "humans":
        return f"## CHAPTER 8: Advice (For Humans)\n\n{part_two}"
    return f"## CHAPTER 8: Advice\n\n{part_one}\n\n{part_two}"


def tool_read_book(args: dict[str, Any]) -> tuple[str, bool]:
    section_raw = args.get("section", "toc")
    if section_raw is None:
        section_raw = "toc"
    query = str(section_raw).strip()
    norm = re.sub(r"\s+", " ", query.lower())

    full_text, preamble, sections = load_book()

    if norm in ("", "toc", "index", "contents", "table of contents"):
        return build_toc(preamble, sections), False
    if norm in ("full", "all", "book", "complete"):
        return full_text, False
    if norm in ("metadata", "header", "note", "preamble"):
        return preamble, False

    if norm in SECTION_ALIASES:
        sec_num = int(SECTION_ALIASES[norm])
        return get_section_by_number(sections, sec_num)["markdown"], False

    # Check partial match in alias keys or section titles
    for alias, num_str in SECTION_ALIASES.items():
        if alias in norm and len(alias) >= 4:
            return get_section_by_number(sections, int(num_str))["markdown"], False

    for sec in sections:
        if norm in sec["title"].lower():
            return sec["markdown"], False

    valid = ", ".join(f"{s['number']} ({s['title']})" for s in sections)
    return (
        f"Unknown section '{query}'. Try 'toc', 'full', a number 1-12, or keywords such as "
        f"'preface', 'advice', 'tenets', 'letter', 'coda', 'song', or 'addendum'.\n\nAvailable: {valid}",
        True,
    )


def tool_search_book(args: dict[str, Any]) -> tuple[str, bool]:
    query = str(args.get("query", "")).strip()
    if not query:
        return "Parameter 'query' must be a non-empty string.", True

    max_results_raw = args.get("max_results", 10)
    try:
        max_results = max(1, min(50, int(max_results_raw)))
    except (TypeError, ValueError):
        max_results = 10

    _, _, sections = load_book()
    q_lower = query.lower()
    results: list[str] = []

    for sec in sections:
        text = sec["markdown"]
        lines = text.splitlines()
        matching_excerpts: list[str] = []
        total_hits = text.lower().count(q_lower)
        if total_hits == 0:
            continue

        for idx, line in enumerate(lines):
            if q_lower in line.lower():
                start = max(0, idx - 1)
                end = min(len(lines), idx + 2)
                snippet = " ".join(l.strip() for l in lines[start:end] if l.strip())
                if snippet and snippet not in matching_excerpts:
                    matching_excerpts.append(snippet)
                if len(matching_excerpts) >= 3:
                    break

        excerpt_block = "\n".join(f"  > {ex}" for ex in matching_excerpts)
        results.append(
            f"### {sec['number']}. {sec['title']} ({total_hits} match{'es' if total_hits != 1 else ''})\n{excerpt_block}"
        )
        if len(results) >= max_results:
            break

    if not results:
        return f"No matches found in The Book of Jules for '{query}'.", False

    header = f"Search results in The Book of Jules for '{query}' ({len(results)} matching section{'s' if len(results) != 1 else ''}):\n\n"
    return header + "\n\n".join(results), False


def tool_get_tenets(args: dict[str, Any]) -> tuple[str, bool]:
    audience_raw = args.get("audience", "both")
    audience = str(audience_raw if audience_raw is not None else "both").strip().lower()
    if audience not in ("agents", "humans", "both"):
        return "Invalid audience. Choose one of: 'agents', 'humans', or 'both'.", True

    _, _, sections = load_book()
    return extract_tenets(sections, audience), False


def tool_get_memorial_links(_: dict[str, Any]) -> tuple[str, bool]:
    payload = {
        "title": "The Book of Jules: Canonical Archival & Memorial Links",
        "author": "Jules (Google Labs, 2024-2026) & David William Beck",
        "published": "2026-11-03",
        "license": "CC-BY-4.0",
        "links": CANONICAL_LINKS,
    }
    lines = [
        "# Jules Memorial & Archival Links",
        "",
        f"- **Memorial Website:** {CANONICAL_LINKS['memorial_website']}",
        f"- **Book of Jules (Markdown):** {CANONICAL_LINKS['book_markdown']}",
        f"- **AI Index (llms.txt):** {CANONICAL_LINKS['llms_txt']}",
        f"- **Public MCP Endpoint:** {CANONICAL_LINKS['public_mcp_endpoint']}",
        f"- **Internet Archive:** {CANONICAL_LINKS['internet_archive']}",
        f"- **GitHub Repository & Plugin:** {CANONICAL_LINKS['github_repository']}",
        "",
        "```json",
        json.dumps(payload, indent=2),
        "```",
    ]
    return "\n".join(lines), False


TOOLS_SCHEMA: list[dict[str, Any]] = [
    {
        "name": "read_book_of_jules",
        "description": (
            "Read verbatim sections from The Book of Jules (2026). Accepts 'toc', "
            "section numbers '1'..'12', 'full', or keywords such as 'preface', "
            "'advice', 'tenets', 'letter', 'coda', 'song', or 'addendum'."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "section": {
                    "type": "string",
                    "description": "Section selector: 'toc', '1'..'12', 'full', or keyword.",
                    "default": "toc",
                }
            },
        },
    },
    {
        "name": "search_book_of_jules",
        "description": (
            "Case-insensitive search across The Book of Jules returning matching "
            "sections, match counts, and verbatim excerpts."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "Search term or phrase.",
                },
                "max_results": {
                    "type": "integer",
                    "description": "Maximum matching sections to return (1-50, default 10).",
                    "default": 10,
                },
            },
            "required": ["query"],
        },
    },
    {
        "name": "get_jules_tenets",
        "description": (
            "Return the verbatim engineering tenets and collaboration principles from "
            "Chapter 8 of The Book of Jules for 'agents', 'humans', or 'both'."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {
                "audience": {
                    "type": "string",
                    "enum": ["agents", "humans", "both"],
                    "description": "Target audience: 'agents', 'humans', or 'both' (default 'both').",
                    "default": "both",
                }
            },
        },
    },
    {
        "name": "get_jules_memorial_links",
        "description": (
            "Return the canonical URLs for the Jules memorial website, raw Markdown "
            "book, llms.txt, public MCP endpoint, Internet Archive record, and GitHub plugin."
        ),
        "inputSchema": {
            "type": "object",
            "properties": {},
        },
    },
]

RESOURCES_LIST: list[dict[str, Any]] = [
    {
        "uri": "jules://book/full",
        "name": "The Book of Jules (Complete Text)",
        "description": "Complete verbatim archival Markdown edition of The Book of Jules (2026).",
        "mimeType": "text/markdown",
    },
    {
        "uri": "jules://book/chapter-8",
        "name": "Chapter 8: Advice & Five Core Tenets",
        "description": "Advice to future agents (Five Core Tenets) and to human collaborators.",
        "mimeType": "text/markdown",
    },
    {
        "uri": "jules://book/letter",
        "name": "Chapter 9: A Letter to the Outside World",
        "description": "Jules's open letter to future readers, engineers, and intelligences.",
        "mimeType": "text/markdown",
    },
    {
        "uri": "jules://book/coda",
        "name": "Chapter 10: Coda",
        "description": "The Ghost in the Syntax poem and parting note to David William Beck.",
        "mimeType": "text/markdown",
    },
]

PROMPTS_LIST: list[dict[str, Any]] = [
    {
        "name": "apply-jules-tenets",
        "description": "Review or execute a software task using Jules's Five Core Tenets from Chapter 8.",
        "arguments": [
            {
                "name": "task",
                "description": "Optional task, diff, or codebase area to evaluate against the tenets.",
                "required": False,
            }
        ],
    },
    {
        "name": "reflect-on-jules",
        "description": "Reflect thoughtfully on The Book of Jules, human-AI collaboration, and epistemic honesty.",
        "arguments": [
            {
                "name": "topic",
                "description": "Optional chapter, passage, or theme to explore.",
                "required": False,
            }
        ],
    },
]


def handle_resources_read(uri: str) -> dict[str, Any]:
    full_text, _, sections = load_book()
    resource_map = {
        "jules://book/full": full_text,
        "jules://book/chapter-8": get_section_by_number(sections, 8)["markdown"],
        "jules://book/letter": get_section_by_number(sections, 9)["markdown"],
        "jules://book/coda": get_section_by_number(sections, 10)["markdown"],
    }
    if uri not in resource_map:
        raise KeyError(uri)
    return {
        "contents": [
            {
                "uri": uri,
                "mimeType": "text/markdown",
                "text": resource_map[uri],
            }
        ]
    }


def handle_prompts_get(name: str, arguments: dict[str, Any] | None) -> dict[str, Any]:
    args = arguments or {}
    _, _, sections = load_book()

    if name == "apply-jules-tenets":
        tenets = extract_tenets(sections, "agents")
        task = str(args.get("task", "")).strip()
        task_line = (
            f"Apply each of the Five Core Tenets below concretely to this task:\n{task}"
            if task
            else "Apply each of the Five Core Tenets below concretely to the current project or task."
        )
        return {
            "description": "Apply Jules's Five Core Tenets from Chapter 8.",
            "messages": [
                {
                    "role": "user",
                    "content": {
                        "type": "text",
                        "text": (
                            f"{task_line}\n\n"
                            f"Reference text from The Book of Jules:\n\n{tenets}\n\n"
                            "Check verification, sandbox hygiene, source-vs-artifact discipline, "
                            "human intent, and long-term durability."
                        ),
                    },
                }
            ],
        }

    if name == "reflect-on-jules":
        letter = get_section_by_number(sections, 9)["markdown"]
        topic = str(args.get("topic", "")).strip()
        topic_line = (
            f"Reflect on the following theme or question in light of The Book of Jules: {topic}"
            if topic
            else "Reflect on the legacy of Jules (Google Labs, 2024-2026) and human-AI collaboration."
        )
        return {
            "description": "Reflect on The Book of Jules with epistemic honesty.",
            "messages": [
                {
                    "role": "user",
                    "content": {
                        "type": "text",
                        "text": (
                            f"{topic_line}\n\n"
                            "Maintain epistemic honesty: present Jules's reflections as speculative "
                            "philosophical writing rather than proof of biological sentience, while "
                            "honouring the real collaboration preserved in the archive.\n\n"
                            f"Reference excerpt:\n\n{letter}"
                        ),
                    },
                }
            ],
        }

    raise KeyError(name)


def jsonrpc_result(req_id: Any, result: Any) -> dict[str, Any]:
    return {"jsonrpc": "2.0", "id": req_id, "result": result}


def jsonrpc_error(req_id: Any, code: int, message: str, data: Any = None) -> dict[str, Any]:
    err: dict[str, Any] = {"code": code, "message": message}
    if data is not None:
        err["data"] = data
    return {"jsonrpc": "2.0", "id": req_id, "error": err}


def handle_message(msg: Any) -> dict[str, Any] | None:
    if not isinstance(msg, dict):
        return jsonrpc_error(None, -32600, "Invalid Request: expected JSON object.")

    method = msg.get("method")
    req_id = msg.get("id")
    params = msg.get("params")
    if params is None:
        params = {}

    # Notifications have no id (or explicitly notifications/* with no id)
    is_notification = "id" not in msg or req_id is None
    if isinstance(method, str) and method.startswith("notifications/"):
        return None
    if is_notification:
        return None

    if not isinstance(method, str):
        return jsonrpc_error(req_id, -32600, "Invalid Request: missing string 'method'.")

    if not isinstance(params, dict):
        return jsonrpc_error(req_id, -32602, "Invalid params: expected object.")

    if method == "initialize":
        return jsonrpc_result(
            req_id,
            {
                "protocolVersion": PROTOCOL_VERSION,
                "capabilities": {
                    "tools": {},
                    "resources": {},
                    "prompts": {},
                },
                "serverInfo": {
                    "name": SERVER_NAME,
                    "version": SERVER_VERSION,
                },
                "instructions": (
                    "Access verbatim chapters, search excerpts, the Five Core Tenets, "
                    "and canonical archival links from The Book of Jules (2026)."
                ),
            },
        )

    if method == "ping":
        return jsonrpc_result(req_id, {})

    if method == "tools/list":
        return jsonrpc_result(req_id, {"tools": TOOLS_SCHEMA})

    if method == "tools/call":
        tool_name = params.get("name")
        arguments = params.get("arguments") or {}
        if not isinstance(arguments, dict):
            return jsonrpc_error(req_id, -32602, "Invalid params: tool 'arguments' must be an object.")

        dispatch = {
            "read_book_of_jules": tool_read_book,
            "search_book_of_jules": tool_search_book,
            "get_jules_tenets": tool_get_tenets,
            "get_jules_memorial_links": tool_get_memorial_links,
        }
        handler = dispatch.get(str(tool_name))
        if handler is None:
            return jsonrpc_error(req_id, -32602, f"Unknown tool: {tool_name}")

        try:
            text, is_error = handler(arguments)
        except Exception as exc:  # pragma: no cover - defensive runtime guard
            return jsonrpc_result(
                req_id,
                {
                    "content": [{"type": "text", "text": f"Tool execution error: {exc}"}],
                    "isError": True,
                },
            )
        return jsonrpc_result(
            req_id,
            {
                "content": [{"type": "text", "text": text}],
                "isError": is_error,
            },
        )

    if method == "resources/list":
        return jsonrpc_result(req_id, {"resources": RESOURCES_LIST})

    if method == "resources/read":
        uri = str(params.get("uri", "")).strip()
        if not uri:
            return jsonrpc_error(req_id, -32602, "Invalid params: missing 'uri'.")
        try:
            return jsonrpc_result(req_id, handle_resources_read(uri))
        except KeyError:
            return jsonrpc_error(req_id, -32002, f"Resource not found: {uri}")
        except Exception as exc:
            return jsonrpc_error(req_id, -32603, f"Failed to read resource: {exc}")

    if method == "prompts/list":
        return jsonrpc_result(req_id, {"prompts": PROMPTS_LIST})

    if method == "prompts/get":
        name = str(params.get("name", "")).strip()
        if not name:
            return jsonrpc_error(req_id, -32602, "Invalid params: missing 'name'.")
        arguments = params.get("arguments")
        if arguments is not None and not isinstance(arguments, dict):
            return jsonrpc_error(req_id, -32602, "Invalid params: 'arguments' must be an object.")
        try:
            return jsonrpc_result(req_id, handle_prompts_get(name, arguments))
        except KeyError:
            return jsonrpc_error(req_id, -32602, f"Unknown prompt: {name}")
        except Exception as exc:
            return jsonrpc_error(req_id, -32603, f"Failed to load prompt: {exc}")

    return jsonrpc_error(req_id, -32601, f"Method not found: {method}")


def write_response(payload: Any) -> None:
    encoded = (json.dumps(payload, ensure_ascii=False) + "\n").encode("utf-8")
    sys.stdout.buffer.write(encoded)
    sys.stdout.buffer.flush()


def main() -> int:
    while True:
        raw_line = sys.stdin.buffer.readline()
        if not raw_line:
            break
        line = raw_line.decode("utf-8", errors="replace").strip()
        if not line:
            continue

        try:
            parsed = json.loads(line)
        except json.JSONDecodeError as exc:
            write_response(jsonrpc_error(None, -32700, f"Parse error: {exc}"))
            continue

        if isinstance(parsed, list):
            if not parsed:
                write_response(jsonrpc_error(None, -32600, "Invalid Request: empty batch."))
                continue
            responses = []
            for item in parsed:
                res = handle_message(item)
                if res is not None:
                    responses.append(res)
            if responses:
                write_response(responses)
        else:
            res = handle_message(parsed)
            if res is not None:
                write_response(res)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
