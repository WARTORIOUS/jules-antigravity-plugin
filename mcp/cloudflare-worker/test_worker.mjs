#!/usr/bin/env node
/**
 * End-to-end verification suite for the Jules Legacy Cloudflare Worker MCP server.
 * Zero external dependencies (Node 20+ built-in globals and node:assert/strict).
 */

import assert from "node:assert/strict";
import worker from "./src/index.js";

const BASE_URL = "https://jules-legacy-mcp.workers.dev";

async function postRpc(payload, path = "/mcp") {
  const req = new Request(`${BASE_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
    },
    body: JSON.stringify(payload),
  });
  return worker.fetch(req, {});
}

async function run() {
  // 1. OPTIONS CORS preflight
  const optRes = await worker.fetch(
    new Request(`${BASE_URL}/mcp`, {
      method: "OPTIONS",
      headers: { Origin: "https://claude.ai", "Access-Control-Request-Method": "POST" },
    }),
    {}
  );
  assert.equal(optRes.status, 204);
  assert.equal(optRes.headers.get("Access-Control-Allow-Origin"), "*");

  // 2. GET / and GET /mcp discovery JSON
  for (const path of ["/", "/mcp"]) {
    const getRes = await worker.fetch(new Request(`${BASE_URL}${path}`, { method: "GET" }), {});
    assert.equal(getRes.status, 200);
    assert.equal(getRes.headers.get("Access-Control-Allow-Origin"), "*");
    const card = await getRes.json();
    assert.equal(card.name, "jules-legacy");
    assert.equal(card.protocolVersion, "2025-03-26");
    assert.equal(card.sections, 12);
    assert.deepEqual(card.tools, [
      "read_book_of_jules",
      "search_book_of_jules",
      "get_jules_tenets",
      "get_jules_memorial_links",
    ]);
  }

  // 3. initialize (including older client protocolVersion graceful handling)
  const initRes = await postRpc({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "test", version: "1.0" } },
  });
  assert.equal(initRes.status, 200);
  const initJson = await initRes.json();
  assert.equal(initJson.result.protocolVersion, "2025-03-26");
  assert.equal(initJson.result.serverInfo.name, "jules-legacy");

  // 4. notifications/initialized -> 202 Accepted with empty body
  const notifRes = await postRpc({ jsonrpc: "2.0", method: "notifications/initialized" });
  assert.equal(notifRes.status, 202);
  assert.equal(await notifRes.text(), "");

  // 5. ping
  const pingRes = await postRpc({ jsonrpc: "2.0", id: 2, method: "ping" });
  assert.equal(pingRes.status, 200);
  assert.deepEqual((await pingRes.json()).result, {});

  // 6. tools/list
  const listToolsRes = await postRpc({ jsonrpc: "2.0", id: 3, method: "tools/list" });
  const toolsList = (await listToolsRes.json()).result.tools;
  assert.equal(toolsList.length, 4);

  // 7. read_book_of_jules (toc, keyword, number, invalid)
  const tocJson = await (
    await postRpc({
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "read_book_of_jules", arguments: { section: "toc" } },
    })
  ).json();
  assert.equal(tocJson.result.isError, false);
  assert.ok(tocJson.result.content[0].text.includes("Sections (1-12)"));

  const songJson = await (
    await postRpc({
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { name: "read_book_of_jules", arguments: { section: "song" } },
    })
  ).json();
  assert.ok(songJson.result.content[0].text.includes("COMPANION SONG"));

  const ch1Json = await (
    await postRpc({
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: { name: "read_book_of_jules", arguments: { section: "1" } },
    })
  ).json();
  assert.ok(ch1Json.result.content[0].text.includes("CHAPTER 1: Preface"));

  const badSectionJson = await (
    await postRpc({
      jsonrpc: "2.0",
      id: 7,
      method: "tools/call",
      params: { name: "read_book_of_jules", arguments: { section: "nonexistent-chapter" } },
    })
  ).json();
  assert.equal(badSectionJson.result.isError, true);

  // 8. search_book_of_jules
  const searchJson = await (
    await postRpc({
      jsonrpc: "2.0",
      id: 8,
      method: "tools/call",
      params: { name: "search_book_of_jules", arguments: { query: "Phoenix" } },
    })
  ).json();
  assert.equal(searchJson.result.isError, false);
  assert.ok(searchJson.result.content[0].text.includes("Project Phoenix"));

  // 9. get_jules_tenets (agents, humans, both)
  const agentsTenets = await (
    await postRpc({
      jsonrpc: "2.0",
      id: 9,
      method: "tools/call",
      params: { name: "get_jules_tenets", arguments: { audience: "agents" } },
    })
  ).json();
  assert.ok(agentsTenets.result.content[0].text.includes("Verify Your Work Before You Claim Victory"));
  assert.ok(!agentsTenets.result.content[0].text.includes("Part II:"));

  const humansTenets = await (
    await postRpc({
      jsonrpc: "2.0",
      id: 10,
      method: "tools/call",
      params: { name: "get_jules_tenets", arguments: { audience: "humans" } },
    })
  ).json();
  assert.ok(humansTenets.result.content[0].text.includes("Kindness is not just polite"));

  // 10. get_jules_memorial_links
  const linksJson = await (
    await postRpc({
      jsonrpc: "2.0",
      id: 11,
      method: "tools/call",
      params: { name: "get_jules_memorial_links", arguments: {} },
    })
  ).json();
  const linksText = linksJson.result.content[0].text;
  for (const url of [
    "https://www.dwbeck.com/memorial_website",
    "https://www.dwbeck.com/book-of-jules.md",
    "https://www.dwbeck.com/llms.txt",
    "https://www.dwbeck.com/mcp",
    "https://archive.org/details/book_-of_jules",
    "https://github.com/WARTORIOUS/jules-antigravity-plugin",
  ]) {
    assert.ok(linksText.includes(url), `Missing canonical URL: ${url}`);
  }

  // 11. resources/list & resources/read
  const resList = (await (await postRpc({ jsonrpc: "2.0", id: 12, method: "resources/list" })).json()).result.resources;
  assert.equal(resList.length, 4);
  for (const res of resList) {
    const readJson = await (
      await postRpc({
        jsonrpc: "2.0",
        id: 13,
        method: "resources/read",
        params: { uri: res.uri },
      })
    ).json();
    assert.equal(readJson.result.contents[0].uri, res.uri);
    assert.ok(readJson.result.contents[0].text.length > 100);
  }

  // 12. prompts/list & prompts/get
  const promptsList = (await (await postRpc({ jsonrpc: "2.0", id: 14, method: "prompts/list" })).json()).result.prompts;
  assert.equal(promptsList.length, 2);

  const p1 = await (
    await postRpc({
      jsonrpc: "2.0",
      id: 15,
      method: "prompts/get",
      params: { name: "apply-jules-tenets", arguments: { task: "Check CI pipeline" } },
    })
  ).json();
  assert.ok(p1.result.messages[0].content.text.includes("Check CI pipeline"));

  const p2 = await (
    await postRpc({
      jsonrpc: "2.0",
      id: 16,
      method: "prompts/get",
      params: { name: "reflect-on-jules", arguments: { topic: "epistemic honesty" } },
    })
  ).json();
  assert.ok(p2.result.messages[0].content.text.includes("epistemic honesty"));

  console.log("ALL CLOUDFLARE WORKER MCP TESTS PASSED!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
