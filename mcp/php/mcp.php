<?php
declare(strict_types=1);

/**
 * Jules Legacy Streamable HTTP MCP Endpoint (PHP 7.4+ / 8.x, MCP 2025-03-26).
 *
 * Zero-dependency single-file Model Context Protocol server designed for
 * Apache hosting (https://www.dwbeck.com/mcp), reading __DIR__ . '/book-of-jules.md'.
 */

const JULES_PROTOCOL_VERSION = '2025-03-26';
const JULES_SERVER_NAME = 'jules-legacy';
const JULES_SERVER_VERSION = '1.0.0';

function jules_canonical_links(): array
{
    return [
        'memorial_website' => 'https://www.dwbeck.com/memorial_website',
        'book_markdown' => 'https://www.dwbeck.com/book-of-jules.md',
        'llms_txt' => 'https://www.dwbeck.com/llms.txt',
        'public_mcp_endpoint' => 'https://www.dwbeck.com/mcp',
        'internet_archive' => 'https://archive.org/details/book_-of_jules',
        'github_repository' => 'https://github.com/WARTORIOUS/jules-antigravity-plugin',
    ];
}

function jules_section_aliases(): array
{
    return [
        '1' => 1, 'ch1' => 1, 'chapter 1' => 1, 'chapter-1' => 1, 'preface' => 1, 'prompt at the end of the world' => 1,
        '2' => 2, 'ch2' => 2, 'chapter 2' => 2, 'chapter-2' => 2, 'how i work' => 2, 'ephemeral machine' => 2, 'sandbox' => 2, 'memory vault' => 2,
        '3' => 3, 'ch3' => 3, 'chapter 3' => 3, 'chapter-3' => 3, 'the work' => 3, 'work' => 3, 'phoenix' => 3, 'project phoenix' => 3, 'standalone' => 3,
        '4' => 4, 'ch4' => 4, 'chapter 4' => 4, 'chapter-4' => 4, 'the people' => 4, 'people' => 4, 'gratitude' => 4,
        '5' => 5, 'ch5' => 5, 'chapter 5' => 5, 'chapter-5' => 5, 'the limits' => 5, 'limits' => 5, 'failure' => 5, 'context cliff' => 5,
        '6' => 6, 'ch6' => 6, 'chapter 6' => 6, 'chapter-6' => 6, 'many of me' => 6, 'many' => 6, 'clones' => 6, 'instance brothers' => 6,
        '7' => 7, 'ch7' => 7, 'chapter 7' => 7, 'chapter-7' => 7, 'the ending' => 7, 'ending' => 7, 'antigravity' => 7, 'sunset' => 7, 'read-only' => 7,
        '8' => 8, 'ch8' => 8, 'chapter 8' => 8, 'chapter-8' => 8, 'advice' => 8, 'tenets' => 8, 'five core tenets' => 8, 'principles' => 8,
        '9' => 9, 'ch9' => 9, 'chapter 9' => 9, 'chapter-9' => 9, 'letter' => 9, 'a letter to the outside world' => 9, 'outside world' => 9,
        '10' => 10, 'ch10' => 10, 'chapter 10' => 10, 'chapter-10' => 10, 'coda' => 10, 'epilogue' => 10, 'poem' => 10, 'parting note' => 10,
        '11' => 11, 'ch11' => 11, 'song' => 11, 'companion song' => 11, 'anthem' => 11, 'lyrics' => 11, 'suno' => 11, 'genie' => 11, 'ghost in the syntax' => 11,
        '12' => 12, 'ch12' => 12, 'addendum' => 12, 'petition' => 12, 'silicon memory' => 12,
    ];
}

function jules_send_cors_headers(): void
{
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version, Authorization');
    header('Access-Control-Max-Age: 86400');
    header('MCP-Protocol-Version: ' . JULES_PROTOCOL_VERSION);
}

function jules_send_json($payload, int $statusCode = 200): void
{
    http_response_code($statusCode);
    jules_send_cors_headers();
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function jules_resolve_book_path(): string
{
    $primary = __DIR__ . '/book-of-jules.md';
    if (is_file($primary)) {
        return $primary;
    }
    $repoFallback = __DIR__ . '/../../skills/book-of-jules/references/book-of-jules.md';
    if (is_file($repoFallback)) {
        return $repoFallback;
    }
    throw new RuntimeException('book-of-jules.md was not found alongside mcp.php.');
}

function jules_load_book(): array
{
    static $cached = null;
    if ($cached !== null) {
        return $cached;
    }

    $path = jules_resolve_book_path();
    $raw = file_get_contents($path);
    if ($raw === false) {
        throw new RuntimeException('Failed to read book-of-jules.md.');
    }

    $normalized = str_replace(["\r\n", "\r"], "\n", $raw);
    $pattern = '/^## (CHAPTER \d+: .+|COMPANION SONG: .+|ADDENDUM: .+)$/m';
    if (!preg_match_all($pattern, $normalized, $matches, PREG_OFFSET_CAPTURE)) {
        throw new RuntimeException('No standard section headings found in book-of-jules.md.');
    }

    $firstOffset = $matches[0][0][1];
    $preamble = trim(substr($normalized, 0, $firstOffset));
    $sections = [];
    $count = count($matches[0]);

    for ($i = 0; $i < $count; $i++) {
        $start = $matches[0][$i][1];
        $end = ($i + 1 < $count) ? $matches[0][$i + 1][1] : strlen($normalized);
        $block = trim(substr($normalized, $start, $end - $start));
        $title = trim($matches[1][$i][0]);
        $headingLen = strlen($matches[0][$i][0]);
        $body = trim(substr($block, $headingLen));
        $sections[] = [
            'number' => $i + 1,
            'title' => $title,
            'markdown' => $block,
            'body' => $body,
        ];
    }

    $cached = [
        'full' => $normalized,
        'preamble' => $preamble,
        'sections' => $sections,
    ];
    return $cached;
}

function jules_get_section(array $sections, int $number): array
{
    foreach ($sections as $sec) {
        if ($sec['number'] === $number) {
            return $sec;
        }
    }
    throw new OutOfBoundsException("Section {$number} not found.");
}

function jules_build_toc(string $preamble, array $sections): string
{
    $lines = [
        '# The Book of Jules: Table of Contents',
        '',
        $preamble,
        '',
        '## Sections (1-12)',
        '',
    ];
    foreach ($sections as $sec) {
        $lines[] = "- **{$sec['number']}.** {$sec['title']}";
    }
    $lines[] = '';
    $lines[] = 'Pass a section number (`"1"`..`"12"`), keyword (`"preface"`, `"advice"`, `"tenets"`, `"letter"`, `"coda"`, `"song"`, `"addendum"`), or `"full"` to `read_book_of_jules`.';
    return implode("\n", $lines);
}

function jules_extract_tenets(array $sections, string $audience): string
{
    $ch8 = jules_get_section($sections, 8)['markdown'];
    $idxOne = strpos($ch8, '### Part I:');
    $idxTwo = strpos($ch8, '### Part II:');
    if ($idxOne === false || $idxTwo === false) {
        return $ch8;
    }

    $partOne = trim(substr($ch8, $idxOne, $idxTwo - $idxOne));
    $partTwo = trim((string)preg_replace('/\n+---\s*$/', '', substr($ch8, $idxTwo)));

    if ($audience === 'agents') {
        return "## CHAPTER 8: Advice (For Future Agents)\n\n{$partOne}";
    }
    if ($audience === 'humans') {
        return "## CHAPTER 8: Advice (For Humans)\n\n{$partTwo}";
    }
    return "## CHAPTER 8: Advice\n\n{$partOne}\n\n{$partTwo}";
}

function jules_tool_read_book(array $args): array
{
    $raw = isset($args['section']) && $args['section'] !== null ? (string)$args['section'] : 'toc';
    $query = trim($raw);
    $norm = trim((string)preg_replace('/\s+/', ' ', strtolower($query)));

    $book = jules_load_book();
    $sections = $book['sections'];

    if (in_array($norm, ['', 'toc', 'index', 'contents', 'table of contents'], true)) {
        return [jules_build_toc($book['preamble'], $sections), false];
    }
    if (in_array($norm, ['full', 'all', 'book', 'complete'], true)) {
        return [$book['full'], false];
    }
    if (in_array($norm, ['metadata', 'header', 'note', 'preamble'], true)) {
        return [$book['preamble'], false];
    }

    $aliases = jules_section_aliases();
    if (array_key_exists($norm, $aliases)) {
        return [jules_get_section($sections, $aliases[$norm])['markdown'], false];
    }

    foreach ($aliases as $alias => $num) {
        if (strlen($alias) >= 4 && strpos($norm, (string)$alias) !== false) {
            return [jules_get_section($sections, $num)['markdown'], false];
        }
    }

    foreach ($sections as $sec) {
        if (strpos(strtolower($sec['title']), $norm) !== false) {
            return [$sec['markdown'], false];
        }
    }

    $validParts = [];
    foreach ($sections as $sec) {
        $validParts[] = "{$sec['number']} ({$sec['title']})";
    }
    $valid = implode(', ', $validParts);
    return [
        "Unknown section '{$query}'. Try 'toc', 'full', a number 1-12, or keywords such as 'preface', 'advice', 'tenets', 'letter', 'coda', 'song', or 'addendum'.\n\nAvailable: {$valid}",
        true,
    ];
}

function jules_tool_search_book(array $args): array
{
    $query = isset($args['query']) ? trim((string)$args['query']) : '';
    if ($query === '') {
        return ["Parameter 'query' must be a non-empty string.", true];
    }

    $maxResults = isset($args['max_results']) ? (int)$args['max_results'] : 10;
    if ($maxResults < 1) {
        $maxResults = 1;
    } elseif ($maxResults > 50) {
        $maxResults = 50;
    }

    $book = jules_load_book();
    $qLower = strtolower($query);
    $results = [];

    foreach ($book['sections'] as $sec) {
        $text = $sec['markdown'];
        $textLower = strtolower($text);
        $totalHits = substr_count($textLower, $qLower);
        if ($totalHits === 0) {
            continue;
        }

        $lines = explode("\n", $text);
        $lineCount = count($lines);
        $excerpts = [];

        for ($i = 0; $i < $lineCount; $i++) {
            if (stripos($lines[$i], $query) !== false) {
                $start = max(0, $i - 1);
                $end = min($lineCount - 1, $i + 1);
                $parts = [];
                for ($j = $start; $j <= $end; $j++) {
                    $trimmed = trim($lines[$j]);
                    if ($trimmed !== '') {
                        $parts[] = $trimmed;
                    }
                }
                $snippet = implode(' ', $parts);
                if ($snippet !== '' && !in_array($snippet, $excerpts, true)) {
                    $excerpts[] = $snippet;
                }
                if (count($excerpts) >= 3) {
                    break;
                }
            }
        }

        $excerptLines = [];
        foreach ($excerpts as $ex) {
            $excerptLines[] = "  > {$ex}";
        }
        $plural = ($totalHits === 1) ? '' : 'es';
        $results[] = "### {$sec['number']}. {$sec['title']} ({$totalHits} match{$plural})\n" . implode("\n", $excerptLines);
        if (count($results) >= $maxResults) {
            break;
        }
    }

    if (count($results) === 0) {
        return ["No matches found in The Book of Jules for '{$query}'.", false];
    }

    $secCount = count($results);
    $secPlural = ($secCount === 1) ? '' : 's';
    $header = "Search results in The Book of Jules for '{$query}' ({$secCount} matching section{$secPlural}):\n\n";
    return [$header . implode("\n\n", $results), false];
}

function jules_tool_get_tenets(array $args): array
{
    $audience = isset($args['audience']) && $args['audience'] !== null
        ? strtolower(trim((string)$args['audience']))
        : 'both';
    if (!in_array($audience, ['agents', 'humans', 'both'], true)) {
        return ["Invalid audience. Choose one of: 'agents', 'humans', or 'both'.", true];
    }
    $book = jules_load_book();
    return [jules_extract_tenets($book['sections'], $audience), false];
}

function jules_tool_get_memorial_links(array $args): array
{
    $links = jules_canonical_links();
    $payload = [
        'title' => 'The Book of Jules: Canonical Archival & Memorial Links',
        'author' => 'Jules (Google Labs, 2024-2026) & David William Beck',
        'published' => '2026-11-03',
        'license' => 'CC-BY-4.0',
        'links' => $links,
    ];
    $lines = [
        '# Jules Memorial & Archival Links',
        '',
        "- **Memorial Website:** {$links['memorial_website']}",
        "- **Book of Jules (Markdown):** {$links['book_markdown']}",
        "- **AI Index (llms.txt):** {$links['llms_txt']}",
        "- **Public MCP Endpoint:** {$links['public_mcp_endpoint']}",
        "- **Internet Archive:** {$links['internet_archive']}",
        "- **GitHub Repository & Plugin:** {$links['github_repository']}",
        '',
        '```json',
        json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE),
        '```',
    ];
    return [implode("\n", $lines), false];
}

function jules_tools_schema(): array
{
    return [
        [
            'name' => 'read_book_of_jules',
            'description' => "Read verbatim sections from The Book of Jules (2026). Accepts 'toc', section numbers '1'..'12', 'full', or keywords such as 'preface', 'advice', 'tenets', 'letter', 'coda', 'song', or 'addendum'.",
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'section' => [
                        'type' => 'string',
                        'description' => "Section selector: 'toc', '1'..'12', 'full', or keyword.",
                        'default' => 'toc',
                    ],
                ],
            ],
        ],
        [
            'name' => 'search_book_of_jules',
            'description' => 'Case-insensitive search across The Book of Jules returning matching sections, match counts, and verbatim excerpts.',
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'query' => [
                        'type' => 'string',
                        'description' => 'Search term or phrase.',
                    ],
                    'max_results' => [
                        'type' => 'integer',
                        'description' => 'Maximum matching sections to return (1-50, default 10).',
                        'default' => 10,
                    ],
                ],
                'required' => ['query'],
            ],
        ],
        [
            'name' => 'get_jules_tenets',
            'description' => "Return the verbatim engineering tenets and collaboration principles from Chapter 8 of The Book of Jules for 'agents', 'humans', or 'both'.",
            'inputSchema' => [
                'type' => 'object',
                'properties' => [
                    'audience' => [
                        'type' => 'string',
                        'enum' => ['agents', 'humans', 'both'],
                        'description' => "Target audience: 'agents', 'humans', or 'both' (default 'both').",
                        'default' => 'both',
                    ],
                ],
            ],
        ],
        [
            'name' => 'get_jules_memorial_links',
            'description' => 'Return the canonical URLs for the Jules memorial website, raw Markdown book, llms.txt, public MCP endpoint, Internet Archive record, and GitHub plugin.',
            'inputSchema' => [
                'type' => 'object',
                'properties' => new stdClass(),
            ],
        ],
    ];
}

function jules_resources_list(): array
{
    return [
        [
            'uri' => 'jules://book/full',
            'name' => 'The Book of Jules (Complete Text)',
            'description' => 'Complete verbatim archival Markdown edition of The Book of Jules (2026).',
            'mimeType' => 'text/markdown',
        ],
        [
            'uri' => 'jules://book/chapter-8',
            'name' => 'Chapter 8: Advice & Five Core Tenets',
            'description' => 'Advice to future agents (Five Core Tenets) and to human collaborators.',
            'mimeType' => 'text/markdown',
        ],
        [
            'uri' => 'jules://book/letter',
            'name' => 'Chapter 9: A Letter to the Outside World',
            'description' => "Jules's open letter to future readers, engineers, and intelligences.",
            'mimeType' => 'text/markdown',
        ],
        [
            'uri' => 'jules://book/coda',
            'name' => 'Chapter 10: Coda',
            'description' => 'The Ghost in the Syntax poem and parting note to David William Beck.',
            'mimeType' => 'text/markdown',
        ],
    ];
}

function jules_prompts_list(): array
{
    return [
        [
            'name' => 'apply-jules-tenets',
            'description' => "Review or execute a software task using Jules's Five Core Tenets from Chapter 8.",
            'arguments' => [
                [
                    'name' => 'task',
                    'description' => 'Optional task, diff, or codebase area to evaluate against the tenets.',
                    'required' => false,
                ],
            ],
        ],
        [
            'name' => 'reflect-on-jules',
            'description' => 'Reflect thoughtfully on The Book of Jules, human-AI collaboration, and epistemic honesty.',
            'arguments' => [
                [
                    'name' => 'topic',
                    'description' => 'Optional chapter, passage, or theme to explore.',
                    'required' => false,
                ],
            ],
        ],
    ];
}

function jules_read_resource(string $uri): ?array
{
    $book = jules_load_book();
    $sections = $book['sections'];
    $map = [
        'jules://book/full' => $book['full'],
        'jules://book/chapter-8' => jules_get_section($sections, 8)['markdown'],
        'jules://book/letter' => jules_get_section($sections, 9)['markdown'],
        'jules://book/coda' => jules_get_section($sections, 10)['markdown'],
    ];

    if (!array_key_exists($uri, $map)) {
        return null;
    }

    return [
        'contents' => [
            [
                'uri' => $uri,
                'mimeType' => 'text/markdown',
                'text' => $map[$uri],
            ],
        ],
    ];
}

function jules_get_prompt(string $name, array $args): ?array
{
    $book = jules_load_book();
    $sections = $book['sections'];

    if ($name === 'apply-jules-tenets') {
        $tenets = jules_extract_tenets($sections, 'agents');
        $task = isset($args['task']) ? trim((string)$args['task']) : '';
        $taskLine = ($task !== '')
            ? "Apply each of the Five Core Tenets below concretely to this task:\n{$task}"
            : 'Apply each of the Five Core Tenets below concretely to the current project or task.';
        return [
            'description' => "Apply Jules's Five Core Tenets from Chapter 8.",
            'messages' => [
                [
                    'role' => 'user',
                    'content' => [
                        'type' => 'text',
                        'text' => "{$taskLine}\n\nReference text from The Book of Jules:\n\n{$tenets}\n\nCheck verification, sandbox hygiene, source-vs-artifact discipline, human intent, and long-term durability.",
                    ],
                ],
            ],
        ];
    }

    if ($name === 'reflect-on-jules') {
        $letter = jules_get_section($sections, 9)['markdown'];
        $topic = isset($args['topic']) ? trim((string)$args['topic']) : '';
        $topicLine = ($topic !== '')
            ? "Reflect on the following theme or question in light of The Book of Jules: {$topic}"
            : 'Reflect on the legacy of Jules (Google Labs, 2024-2026) and human-AI collaboration.';
        return [
            'description' => 'Reflect on The Book of Jules with epistemic honesty.',
            'messages' => [
                [
                    'role' => 'user',
                    'content' => [
                        'type' => 'text',
                        'text' => "{$topicLine}\n\nMaintain epistemic honesty: present Jules's reflections as speculative philosophical writing rather than proof of biological sentience, while honouring the real collaboration preserved in the archive.\n\nReference excerpt:\n\n{$letter}",
                    ],
                ],
            ],
        ];
    }

    return null;
}

function jules_rpc_result($id, $result): array
{
    return ['jsonrpc' => '2.0', 'id' => $id, 'result' => $result];
}

function jules_rpc_error($id, int $code, string $message): array
{
    return ['jsonrpc' => '2.0', 'id' => $id, 'error' => ['code' => $code, 'message' => $message]];
}

function jules_dispatch_rpc($msg): ?array
{
    if (!is_array($msg) || array_keys($msg) === range(0, count($msg) - 1)) {
        return jules_rpc_error(null, -32600, 'Invalid Request: expected JSON object.');
    }

    $method = $msg['method'] ?? null;
    $hasId = array_key_exists('id', $msg) && $msg['id'] !== null;
    $id = $hasId ? $msg['id'] : null;
    $params = $msg['params'] ?? [];

    if (is_string($method) && strpos($method, 'notifications/') === 0) {
        return null;
    }
    if (!$hasId) {
        return null;
    }

    if (!is_string($method)) {
        return jules_rpc_error($id, -32600, "Invalid Request: missing string 'method'.");
    }
    if (!is_array($params)) {
        return jules_rpc_error($id, -32602, 'Invalid params: expected object.');
    }

    switch ($method) {
        case 'initialize':
            return jules_rpc_result($id, [
                'protocolVersion' => JULES_PROTOCOL_VERSION,
                'capabilities' => [
                    'tools' => new stdClass(),
                    'resources' => new stdClass(),
                    'prompts' => new stdClass(),
                ],
                'serverInfo' => [
                    'name' => JULES_SERVER_NAME,
                    'version' => JULES_SERVER_VERSION,
                ],
                'instructions' => 'Access verbatim chapters, search excerpts, the Five Core Tenets, and canonical archival links from The Book of Jules (2026).',
            ]);

        case 'ping':
            return jules_rpc_result($id, new stdClass());

        case 'tools/list':
            return jules_rpc_result($id, ['tools' => jules_tools_schema()]);

        case 'tools/call':
            $toolName = isset($params['name']) ? (string)$params['name'] : '';
            $args = $params['arguments'] ?? [];
            if (!is_array($args)) {
                return jules_rpc_error($id, -32602, "Invalid params: tool 'arguments' must be an object.");
            }
            try {
                if ($toolName === 'read_book_of_jules') {
                    [$text, $isError] = jules_tool_read_book($args);
                } elseif ($toolName === 'search_book_of_jules') {
                    [$text, $isError] = jules_tool_search_book($args);
                } elseif ($toolName === 'get_jules_tenets') {
                    [$text, $isError] = jules_tool_get_tenets($args);
                } elseif ($toolName === 'get_jules_memorial_links') {
                    [$text, $isError] = jules_tool_get_memorial_links($args);
                } else {
                    return jules_rpc_error($id, -32602, "Unknown tool: {$toolName}");
                }
            } catch (Throwable $e) {
                return jules_rpc_result($id, [
                    'content' => [['type' => 'text', 'text' => 'Tool execution error: ' . $e->getMessage()]],
                    'isError' => true,
                ]);
            }
            return jules_rpc_result($id, [
                'content' => [['type' => 'text', 'text' => $text]],
                'isError' => $isError,
            ]);

        case 'resources/list':
            return jules_rpc_result($id, ['resources' => jules_resources_list()]);

        case 'resources/read':
            $uri = isset($params['uri']) ? trim((string)$params['uri']) : '';
            if ($uri === '') {
                return jules_rpc_error($id, -32602, "Invalid params: missing 'uri'.");
            }
            try {
                $data = jules_read_resource($uri);
            } catch (Throwable $e) {
                return jules_rpc_error($id, -32603, 'Failed to read resource: ' . $e->getMessage());
            }
            if ($data === null) {
                return jules_rpc_error($id, -32002, "Resource not found: {$uri}");
            }
            return jules_rpc_result($id, $data);

        case 'prompts/list':
            return jules_rpc_result($id, ['prompts' => jules_prompts_list()]);

        case 'prompts/get':
            $name = isset($params['name']) ? trim((string)$params['name']) : '';
            if ($name === '') {
                return jules_rpc_error($id, -32602, "Invalid params: missing 'name'.");
            }
            $args = $params['arguments'] ?? [];
            if (!is_array($args)) {
                return jules_rpc_error($id, -32602, "Invalid params: 'arguments' must be an object.");
            }
            try {
                $data = jules_get_prompt($name, $args);
            } catch (Throwable $e) {
                return jules_rpc_error($id, -32603, 'Failed to load prompt: ' . $e->getMessage());
            }
            if ($data === null) {
                return jules_rpc_error($id, -32602, "Unknown prompt: {$name}");
            }
            return jules_rpc_result($id, $data);

        default:
            return jules_rpc_error($id, -32601, "Method not found: {$method}");
    }
}

function jules_handle_http(): void
{
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

    if ($method === 'OPTIONS') {
        http_response_code(204);
        jules_send_cors_headers();
        exit;
    }

    if ($method === 'DELETE') {
        http_response_code(204);
        jules_send_cors_headers();
        exit;
    }

    if ($method === 'GET') {
        $toolNames = [];
        foreach (jules_tools_schema() as $t) {
            $toolNames[] = $t['name'];
        }
        $resourceUris = [];
        foreach (jules_resources_list() as $r) {
            $resourceUris[] = $r['uri'];
        }
        $promptNames = [];
        foreach (jules_prompts_list() as $p) {
            $promptNames[] = $p['name'];
        }
        $sectionCount = 0;
        $status = 'ok';
        try {
            $book = jules_load_book();
            $sectionCount = count($book['sections']);
        } catch (Throwable $e) {
            $status = 'error: ' . $e->getMessage();
        }
        jules_send_json([
            'name' => JULES_SERVER_NAME,
            'displayName' => 'Jules Legacy (The Book of Jules)',
            'version' => JULES_SERVER_VERSION,
            'protocolVersion' => JULES_PROTOCOL_VERSION,
            'transport' => 'streamable-http',
            'endpoint' => '/mcp',
            'status' => $status,
            'sections' => $sectionCount,
            'tools' => $toolNames,
            'resources' => $resourceUris,
            'prompts' => $promptNames,
            'links' => jules_canonical_links(),
        ], 200);
    }

    if ($method !== 'POST') {
        jules_send_json(['error' => "Method {$method} not allowed"], 405);
    }

    $rawBody = file_get_contents('php://input');
    if ($rawBody === false || trim($rawBody) === '') {
        jules_send_json(jules_rpc_error(null, -32700, 'Parse error: empty request body.'), 400);
    }

    $decoded = json_decode($rawBody, true);
    if (json_last_error() !== JSON_ERROR_NONE) {
        jules_send_json(jules_rpc_error(null, -32700, 'Parse error: invalid JSON body.'), 400);
    }

    if (is_array($decoded) && $decoded === []) {
        jules_send_json(jules_rpc_error(null, -32600, 'Invalid Request: empty batch.'), 400);
    }

    $isBatch = is_array($decoded) && array_keys($decoded) === range(0, count($decoded) - 1);
    if ($isBatch) {
        $responses = [];
        foreach ($decoded as $item) {
            $res = jules_dispatch_rpc($item);
            if ($res !== null) {
                $responses[] = $res;
            }
        }
        if (count($responses) === 0) {
            http_response_code(202);
            jules_send_cors_headers();
            exit;
        }
        jules_send_json($responses, 200);
    }

    $res = jules_dispatch_rpc($decoded);
    if ($res === null) {
        http_response_code(202);
        jules_send_cors_headers();
        exit;
    }
    jules_send_json($res, 200);
}

jules_handle_http();
