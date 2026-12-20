// Tests for the VeriLedger stdio MCP server, run with Node's built-in test runner (`npm test`).
//
// They spawn the compiled dist/index.js over stdio, as an MCP host does. The unauthenticated
// client gets no VERILEDGER_API_KEY or X402_BUYER_PRIVATE_KEY, and X402_HUB_URL points at a
// mock hub on 127.0.0.1, so no test can sign a payment or reach the live hub.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const SERVER = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const SCHEMA_SNAPSHOT = fileURLToPath(new URL("./fixtures/tool-schemas.json", import.meta.url));

// The 18 public stdio tools (1 free catalog + 17 paid VeriLedger v2.0 tools).
const EXPECTED_TOOLS = [
  "get_catalog",
  "audit_crypto_token",
  "chain_native_balance",
  "chain_token_balance",
  "chain_token_info",
  "chain_transaction_status",
  "chain_address_info",
  "chain_ens_resolve",
  "chain_portfolio",
  "company_search",
  "company_profile",
  "company_financials",
  "company_filings",
  "company_insider_trades",
  "entity_search",
  "entity_company",
  "entity_person",
  "token_verdict",
];
const FREE_TOOLS = new Set(["get_catalog"]);

const FREE_HINTS = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const PAID_HINTS = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true };
const HINT_KEYS = Object.keys(FREE_HINTS);

const PAYMENT_HEADERS = ["payment-signature", "x-payment"];
const TEST_API_KEY = "vl_stdio_test_key";

// Mock hub: catalog answers 200; paid routes accept Bearer TEST_API_KEY else answer 402.
const hubRequests = [];
const hub = http.createServer((req, res) => {
  hubRequests.push({ method: req.method, url: req.url, headers: req.headers });
  req.resume();
  if (req.url === "/") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ service: "VeriLedger", version: "2.0.0" }));
    return;
  }
  if (req.headers.authorization === `Bearer ${TEST_API_KEY}`) {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, route: req.url, auth: "bearer" }));
    return;
  }
  const challenge = { x402Version: 2, accepts: [{ scheme: "exact", network: "eip155:8453", amount: "2000" }] };
  res.writeHead(402, {
    "content-type": "application/json",
    "payment-required": Buffer.from(JSON.stringify(challenge)).toString("base64"),
  });
  res.end("{}");
});

let client;
let tools;

before(
  async () => {
    await new Promise((resolve) => hub.listen(0, "127.0.0.1", resolve));
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [SERVER],
      env: { X402_HUB_URL: `http://127.0.0.1:${hub.address().port}` },
      stderr: "pipe",
    });
    client = new Client({ name: "veriledger-mcp-tests", version: "0.0.0" });
    await client.connect(transport);
    ({ tools } = await client.listTools());
  },
  { timeout: 30_000 },
);

after(async () => {
  await client?.close();
  hub.closeAllConnections();
  await new Promise((resolve) => hub.close(resolve));
});

test("the tool set is exactly the expected 18 VeriLedger stdio tools", () => {
  const names = tools.map((t) => t.name);
  assert.deepEqual([...names].sort(), [...EXPECTED_TOOLS].sort());
});

test("tool names are unique", () => {
  const names = tools.map((t) => t.name);
  assert.equal(new Set(names).size, names.length);
});

test("every tool exposes an object input schema with described properties", () => {
  for (const tool of tools) {
    assert.equal(tool.inputSchema?.type, "object", `${tool.name}: inputSchema.type`);
    const props = tool.inputSchema.properties ?? {};
    assert.equal(typeof props, "object", `${tool.name}: properties`);
    for (const [key, schema] of Object.entries(props)) {
      assert.ok(schema.description?.trim(), `${tool.name}.${key}: missing description`);
    }
  }
});

function contractOf(schema) {
  const out = {};
  for (const key of ["type", "enum", "format", "default"]) {
    if (schema[key] !== undefined) out[key] = schema[key];
  }
  if (schema.items) out.items = contractOf(schema.items);
  return out;
}

function argumentContracts() {
  return Object.fromEntries(
    tools.map((tool) => [
      tool.name,
      {
        required: [...(tool.inputSchema.required ?? [])].sort(),
        properties: Object.fromEntries(
          Object.entries(tool.inputSchema.properties ?? {}).map(([key, schema]) => [key, contractOf(schema)]),
        ),
      },
    ]),
  );
}

test("argument schemas match the committed snapshot", () => {
  const current = argumentContracts();
  if (process.env.UPDATE_SCHEMA_SNAPSHOT === "1") {
    writeFileSync(SCHEMA_SNAPSHOT, `${JSON.stringify(current, null, 2)}\n`);
  }
  assert.deepEqual(current, JSON.parse(readFileSync(SCHEMA_SNAPSHOT, "utf8")));
});

test("every tool has a title and all four annotation hints with honest values", () => {
  for (const tool of tools) {
    assert.ok(tool.title?.trim(), `${tool.name}: title`);
    assert.equal(tool.annotations?.title, tool.title, `${tool.name}: annotations.title`);
    for (const key of HINT_KEYS) {
      assert.equal(typeof tool.annotations[key], "boolean", `${tool.name}: ${key} must be set`);
    }
    const hints = Object.fromEntries(HINT_KEYS.map((key) => [key, tool.annotations[key]]));
    assert.deepEqual(hints, FREE_TOOLS.has(tool.name) ? FREE_HINTS : PAID_HINTS, tool.name);
  }
});

test("descriptions agree with the free/paid annotations", () => {
  for (const tool of tools) {
    if (FREE_TOOLS.has(tool.name)) {
      assert.match(tool.description, /^FREE \(\$0\.00\)/, tool.name);
    } else {
      assert.match(tool.description, /\(\$0\.\d+ USDC on Base\)/, tool.name);
    }
  }
});

test("with no credentials configured, get_catalog reports false and returns structuredContent", async () => {
  const result = await client.callTool({ name: "get_catalog", arguments: {} });
  assert.notEqual(result.isError, true);
  const body = JSON.parse(result.content[0].text);
  assert.equal(body.service, "VeriLedger");
  assert.equal(body.version, "2.0.0");
  assert.equal(body.apiKeyConfigured, false);
  assert.equal(body.buyerWalletConfigured, false);
  assert.deepEqual(body.hub, { service: "VeriLedger", version: "2.0.0" });
  assert.deepEqual(result.structuredContent, body);
});

function minimalArgs(inputSchema) {
  const args = {};
  for (const key of inputSchema.required ?? []) {
    const schema = inputSchema.properties[key];
    if (schema.enum) args[key] = schema.enum[0];
    else if (schema.type === "number") args[key] = 1;
    else if (schema.type === "array") args[key] = [];
    else if (schema.format === "uri") args[key] = "https://example.com";
    else args[key] = "0x0000000000000000000000000000000000000001";
  }
  return args;
}

test("with no credentials, every paid tool fails cleanly with quote and no payment or tryponcho links", async () => {
  const paid = tools.filter((t) => !FREE_TOOLS.has(t.name));
  assert.equal(paid.length, EXPECTED_TOOLS.length - FREE_TOOLS.size);
  for (const tool of paid) {
    const start = hubRequests.length;
    const result = await client.callTool({ name: tool.name, arguments: minimalArgs(tool.inputSchema) });
    const text = result.content?.[0]?.text ?? "";
    assert.equal(result.isError, true, `${tool.name}: must be an error result`);
    assert.match(text, /HTTP 402 Payment Required/, tool.name);
    assert.match(text, /\$0\.002 USDC on eip155:8453/, `${tool.name}: quote`);
    assert.match(text, /VERILEDGER_API_KEY/, `${tool.name}: api key hint`);
    assert.match(text, /X402_BUYER_PRIVATE_KEY/, `${tool.name}: wallet hint`);
    assert.equal(text.includes("tryponcho.com"), false, `${tool.name}: stale tryponcho link`);
    const sent = hubRequests.slice(start);
    assert.equal(sent.length, 1, `${tool.name}: exactly one hub request`);
    for (const header of PAYMENT_HEADERS) {
      assert.equal(sent[0].headers[header], undefined, `${tool.name}: sent ${header}`);
    }
  }
});

test("with VERILEDGER_API_KEY set, paid calls send Bearer auth (no x402 headers) and return structuredContent", async () => {
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [SERVER],
    env: {
      X402_HUB_URL: `http://127.0.0.1:${hub.address().port}`,
      VERILEDGER_API_KEY: TEST_API_KEY,
    },
    stderr: "pipe",
  });
  const authedClient = new Client({ name: "veriledger-mcp-bearer-test", version: "0.0.0" });
  try {
    await authedClient.connect(transport);
    const cat = await authedClient.callTool({ name: "get_catalog", arguments: {} });
    assert.equal(cat.structuredContent?.apiKeyConfigured, true);

    const start = hubRequests.length;
    const res = await authedClient.callTool({
      name: "company_search",
      arguments: { q: "nvidia" },
    });
    assert.notEqual(res.isError, true);
    assert.deepEqual(res.structuredContent, {
      ok: true,
      route: "/v1/company/search?q=nvidia",
      auth: "bearer",
    });
    const sent = hubRequests.slice(start);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].headers.authorization, `Bearer ${TEST_API_KEY}`);
    for (const header of PAYMENT_HEADERS) {
      assert.equal(sent[0].headers[header], undefined);
    }
  } finally {
    await authedClient.close();
  }
});
