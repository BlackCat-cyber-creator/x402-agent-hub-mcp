#!/usr/bin/env node
/**
 * VeriLedger — Model Context Protocol (MCP) Stdio Client Server (v2.0.0)
 *
 * Connects Claude Desktop, Claude Code, Cursor, Windsurf, OpenCode, and any MCP host
 * to the live VeriLedger gateway with dual authentication:
 *   1. VERILEDGER_API_KEY      - Optional Bearer API key (bypasses x402 per-call payment)
 *   2. X402_BUYER_PRIVATE_KEY  - Optional scoped EVM private key (0x...) funded with $1-$5 USDC on Base Mainnet
 *   3. X402_HUB_URL            - Optional gateway override (defaults to https://x402-agent-hub.x402-agent-hub.workers.dev)
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { wrapFetchWithPayment, x402Client } from "@x402/fetch";
import { registerExactEvmScheme } from "@x402/evm/exact/client";
import { privateKeyToAccount } from "viem/accounts";
import { z } from "zod";
const DEFAULT_HUB_URL = "https://x402-agent-hub.x402-agent-hub.workers.dev";
const HUB_URL = (process.env.X402_HUB_URL || DEFAULT_HUB_URL).replace(/\/$/, "");
const API_KEY = process.env.VERILEDGER_API_KEY?.trim() || undefined;
const RAW_KEY = process.env.X402_BUYER_PRIVATE_KEY?.trim();
const BUYER_KEY = RAW_KEY
    ? (RAW_KEY.startsWith("0x") ? RAW_KEY : `0x${RAW_KEY}`)
    : undefined;
function buildHttpFetcher() {
    if (!BUYER_KEY)
        return fetch;
    const signer = privateKeyToAccount(BUYER_KEY);
    const client = new x402Client();
    registerExactEvmScheme(client, { signer });
    return wrapFetchWithPayment(fetch, client);
}
const paidFetch = buildHttpFetcher();
const INSTRUCTIONS = [
    "VeriLedger provides verified Financial & Onchain Intelligence across 4 families:",
    "Token Security (verdicts & honeypot/tax/liquidity audits), 7-chain EVM Onchain Reads,",
    "US public-company SEC EDGAR data, and global Wikidata Entity Enrichment.",
    "Call get_catalog (FREE) to inspect routes, pricing, and auth readiness.",
    "For paid tools, configure VERILEDGER_API_KEY (Bearer) or X402_BUYER_PRIVATE_KEY (Base USDC via x402 v2).",
    "For free rate-limited previews with zero key or wallet, connect directly to the remote MCP at /mcp.",
    "Failed reads and invalid inputs are never charged.",
].join(" ");
function okResult(payload) {
    const structured = payload && typeof payload === "object" && !Array.isArray(payload)
        ? payload
        : { data: payload };
    return {
        content: [{ type: "text", text: JSON.stringify(payload, null, 2) }],
        structuredContent: structured,
    };
}
async function callHub(path, init) {
    const headers = {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
    };
    if (API_KEY) {
        headers["Authorization"] = `Bearer ${API_KEY}`;
    }
    const requester = API_KEY ? fetch : paidFetch;
    const res = await requester(`${HUB_URL}${path}`, { ...init, headers });
    if (res.status === 402) {
        const paymentHeader = res.headers.get("payment-required");
        let quoteDetails = "";
        if (paymentHeader) {
            try {
                const decoded = JSON.parse(Buffer.from(paymentHeader, "base64").toString("utf8"));
                const accept = decoded?.accepts?.[0];
                if (accept?.amount) {
                    const usd = (Number(accept.amount) / 1_000_000).toFixed(3);
                    quoteDetails = ` (Quote: $${usd} USDC on ${accept.network})`;
                }
            }
            catch {
                // ignore header parse error
            }
        }
        throw new Error(`HTTP 402 Payment Required${quoteDetails}. Configure VERILEDGER_API_KEY (Bearer auth) or X402_BUYER_PRIVATE_KEY (scoped Base Mainnet USDC wallet, $1-$5). Free rate-limited previews are available at ${HUB_URL}/mcp.`);
    }
    const text = await res.text();
    if (!res.ok) {
        throw new Error(`VeriLedger returned HTTP ${res.status}: ${text}`);
    }
    try {
        return okResult(JSON.parse(text));
    }
    catch {
        return { content: [{ type: "text", text }] };
    }
}
const server = new McpServer({
    name: "veriledger",
    version: "2.0.0",
}, {
    instructions: INSTRUCTIONS,
});
// MCP tool annotations (hints for hosts and agent directories). get_catalog is the only
// free tool. Every paid tool either uses a Bearer API key or triggers an irreversible Base
// USDC payment at the listed price, so it is marked not read-only and not idempotent.
const FREE_READ = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true };
const PAID_CALL = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true };
function toolInfo(title, hints) {
    return { title, annotations: { title, ...hints } };
}
server.registerTool("get_catalog", {
    ...toolInfo("VeriLedger catalog", FREE_READ),
    description: "FREE ($0.00): Inspect the live VeriLedger catalog (17 paid endpoints + 4 remote free previews), per-call Base USDC pricing, and local auth readiness (Bearer API key or x402 wallet).",
    inputSchema: {},
}, async () => {
    const res = await fetch(`${HUB_URL}/`, {
        headers: { Accept: "application/json" },
    });
    const catalog = await res.json();
    return okResult({
        service: "VeriLedger",
        version: "2.0.0",
        apiKeyConfigured: Boolean(API_KEY),
        buyerWalletConfigured: Boolean(BUYER_KEY),
        remoteMcpEndpoint: `${HUB_URL}/mcp`,
        hub: catalog,
    });
});
server.registerTool("audit_crypto_token", {
    ...toolInfo("Crypto token audit", PAID_CALL),
    description: "Audit any Base, Ethereum, Arbitrum, Optimism, Polygon, BSC, Avalanche, or Solana token contract for honeypots, buy/sell transfer taxes, hidden ownership, whale concentration, LP locks, live DEX liquidity depth, and AMM slippage impact for an intended USD trade size. On Base, Ethereum, BSC, Arbitrum, Optimism and Polygon it also simulates a real buy -> sell round trip to measure actual taxes and confirm the token can be sold ($0.01 USDC on Base).",
    inputSchema: {
        tokenAddress: z
            .string()
            .describe("0x-prefixed EVM token contract address or Base58 Solana mint address"),
        chain: z
            .enum(["base", "ethereum", "arbitrum", "optimism", "polygon", "bsc", "avalanche", "solana"])
            .optional()
            .describe("Target chain (defaults to 'base' for 0x addresses or 'solana' for Base58)"),
        intendedOrderUsd: z
            .number()
            .optional()
            .describe("Intended swap size in USD to estimate AMM pool price impact (default 1000)"),
    },
}, async (input) => callHub("/v1/crypto/token-audit", {
    method: "POST",
    body: JSON.stringify(input),
}));
// Coherent VeriLedger GET data APIs across Token Verdict, 7-chain EVM reads, SEC EDGAR, and Wikidata.
// Failed reads (bad input, not found, upstream outage) return an error status and are never charged.
const CHAIN = z
    .string()
    .optional()
    .describe("base (default), ethereum, arbitrum, optimism, polygon, bsc or avalanche");
const ADDRESS = z.string().describe("0x-prefixed wallet or contract address");
const TOKEN = z.string().describe("0x-prefixed ERC-20 token contract address");
const TICKER = z.string().optional().describe("US stock ticker, e.g. AAPL or BRK.B (or pass cik)");
const CIK = z.string().optional().describe("SEC Central Index Key, e.g. 320193 (alternative to ticker)");
const DATA_TOOLS = [
    {
        name: "chain_native_balance",
        title: "Native coin balance",
        path: "/v1/chain/balance",
        description: "Native coin balance (ETH, BNB, POL, AVAX) of any address on 7 EVM chains, raw and formatted ($0.002 USDC on Base).",
        shape: { chain: CHAIN, address: ADDRESS },
    },
    {
        name: "chain_token_balance",
        title: "ERC-20 token balance",
        path: "/v1/chain/token-balance",
        description: "ERC-20 balance of an address, already scaled by the token's decimals, with symbol ($0.002 USDC on Base).",
        shape: { chain: CHAIN, address: ADDRESS, token: TOKEN },
    },
    {
        name: "chain_token_info",
        title: "ERC-20 token info",
        path: "/v1/chain/token-info",
        description: "ERC-20 name, symbol, decimals and formatted total supply ($0.002 USDC on Base).",
        shape: { chain: CHAIN, token: TOKEN },
    },
    {
        name: "chain_transaction_status",
        title: "Transaction status",
        path: "/v1/chain/tx",
        description: "Transaction status (pending/success/reverted), confirmations, block time, value and all-in fee incl. L1 data fee ($0.002 USDC on Base).",
        shape: { chain: CHAIN, hash: z.string().describe("0x-prefixed 32-byte transaction hash") },
    },
    {
        name: "chain_address_info",
        title: "Address classification",
        path: "/v1/chain/address-info",
        description: "Classify an address before interacting: EOA, EIP-7702-delegated EOA or contract, nonce, balance, and proxy implementation (EIP-1967, ZeppelinOS, EIP-1167) ($0.003 USDC on Base).",
        shape: { chain: CHAIN, address: ADDRESS },
    },
    {
        name: "chain_ens_resolve",
        title: "ENS resolve",
        path: "/v1/chain/ens",
        description: "Resolve an ENS name to an address, or an address to its primary ENS name. Pass exactly one of name/address ($0.002 USDC on Base).",
        shape: {
            name: z.string().optional().describe("ENS name, e.g. vitalik.eth"),
            address: z.string().optional().describe("Address to reverse-resolve"),
        },
    },
    {
        name: "chain_portfolio",
        title: "Multichain portfolio",
        path: "/v1/chain/portfolio",
        description: "One-call multichain portfolio: native + USDC/USDT balances on Base, Ethereum, Arbitrum, Optimism, Polygon, BSC and Avalanche, with total stablecoin USD ($0.005 USDC on Base).",
        shape: {
            address: ADDRESS,
            chains: z.string().optional().describe("Optional comma-separated subset, e.g. base,arbitrum"),
        },
    },
    {
        name: "company_search",
        title: "US public company search",
        path: "/v1/company/search",
        description: "Find a US public company's ticker, legal name, exchange and SEC CIK by name or ticker ($0.002 USDC on Base).",
        shape: {
            q: z.string().describe("Ticker or company name fragment, e.g. nvidia"),
            limit: z.string().optional().describe("Max results, 1-25 (default 10)"),
        },
    },
    {
        name: "company_profile",
        title: "SEC company profile",
        path: "/v1/company/profile",
        description: "SEC company profile: industry, exchanges, fiscal year end, address, former names and links to the latest 10-K/10-Q/8-K ($0.002 USDC on Base).",
        shape: { ticker: TICKER, cik: CIK },
    },
    {
        name: "company_financials",
        title: "SEC company financials",
        path: "/v1/company/financials",
        description: "Annual or quarterly fundamentals from SEC XBRL (US-GAAP filers): revenue, operating/net income, diluted EPS, operating cash flow, capex, free cash flow, assets, liabilities, equity, cash, margins and YoY growth ($0.005 USDC on Base).",
        shape: {
            ticker: TICKER,
            cik: CIK,
            period: z.string().optional().describe("annual (default) or quarterly"),
            limit: z.string().optional().describe("Number of periods, 1-12 (default 4)"),
        },
    },
    {
        name: "company_filings",
        title: "SEC filings",
        path: "/v1/company/filings",
        description: "Latest SEC filings (10-K, 10-Q, 8-K, S-1...) with 8-K item numbers and direct document links, filterable by form and date ($0.002 USDC on Base).",
        shape: {
            ticker: TICKER,
            cik: CIK,
            form: z.string().optional().describe("Comma-separated form types, e.g. 10-K,8-K"),
            since: z.string().optional().describe("Only filings on/after YYYY-MM-DD"),
            limit: z.string().optional().describe("Max filings, 1-50 (default 10)"),
        },
    },
    {
        name: "company_insider_trades",
        title: "SEC Form 4 insider trades",
        path: "/v1/company/insider-trades",
        description: "Parsed SEC Form 4 insider trades: insider name and role, buy/sell/award code, shares, price, USD value, holdings after, 10b5-1 flag, plus a buy/sell summary ($0.005 USDC on Base).",
        shape: {
            ticker: TICKER,
            cik: CIK,
            limit: z.string().optional().describe("Recent Form 4 filings to parse, 1-20 (default 10)"),
        },
    },
    {
        name: "entity_search",
        title: "Company and person search",
        path: "/v1/entity/search",
        description: "Find companies or notable people by name with Wikidata IDs, descriptions and Wikipedia links, to pick the right entity before enriching ($0.002 USDC on Base).",
        shape: {
            q: z.string().describe("Name to search, e.g. grab"),
            type: z.string().optional().describe("company, person or any (default any)"),
            limit: z.string().optional().describe("Max results, 1-20 (default 5)"),
        },
    },
    {
        name: "entity_company",
        title: "Company enrichment",
        path: "/v1/entity/company",
        description: "Enrich any company worldwide (private, startup or listed) by name, website domain or Wikidata ID: website, founded, HQ, industries, CEO, founders, employees, revenue, stock listings, LEI/ISIN, parent/subsidiaries, official X/LinkedIn/GitHub/Instagram, logo and Wikipedia summary ($0.003 USDC on Base).",
        shape: {
            name: z.string().optional().describe("Company name, e.g. Stripe"),
            domain: z.string().optional().describe("Company website or domain, e.g. stripe.com"),
            id: z.string().optional().describe("Wikidata item ID, e.g. Q7624104"),
        },
    },
    {
        name: "entity_person",
        title: "Notable person profile",
        path: "/v1/entity/person",
        description: "Professional profile of a notable person (founder, executive, public figure): occupations, current employers and positions, education, birth year and public X/LinkedIn/GitHub accounts. No family or residence data ($0.003 USDC on Base).",
        shape: {
            name: z.string().optional().describe("Person's name, e.g. Jensen Huang"),
            id: z.string().optional().describe("Wikidata item ID, e.g. Q305177"),
        },
    },
    {
        name: "token_verdict",
        title: "Token verdict (A-F grade)",
        path: "/v1/crypto/token-verdict",
        description: "Token verdict / rug check: an A-F safety grade, a one-line verdict and a short plain-language take on any token on Base, Ethereum, BSC, Arbitrum, Optimism, Polygon, Avalanche or Solana, plus a shareable verdict page and card image. Grounded in the full token audit (live simulated buy then sell, taxes, honeypot and owner-power checks, DEX liquidity, holder concentration), which is included. The grade comes from the audit, never the AI ($0.015 USDC on Base).",
        shape: {
            token: z.string().describe("Token contract address: 0x-prefixed on EVM chains, base58 mint on Solana"),
            chain: z.string().optional().describe("base (default), ethereum, bsc, arbitrum, optimism, polygon, avalanche or solana"),
        },
    },
];
for (const tool of DATA_TOOLS) {
    const config = { ...toolInfo(tool.title, PAID_CALL), description: tool.description, inputSchema: tool.shape };
    server.registerTool(tool.name, config, async (args) => {
        const query = new URLSearchParams();
        for (const [key, value] of Object.entries(args)) {
            if (typeof value === "string" && value.trim())
                query.set(key, value.trim());
        }
        const qs = query.toString();
        return callHub(qs ? `${tool.path}?${qs}` : tool.path, { method: "GET" });
    });
}
async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
}
main().catch((err) => {
    console.error("MCP server fatal error:", err);
    process.exit(1);
});
