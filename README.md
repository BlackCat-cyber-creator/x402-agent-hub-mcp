# VeriLedger — MCP Server & Agent Skill

> **Verified Financial & Onchain Intelligence for AI Agents & Developers** (`v2.0.0`)
>
> **17 paid APIs** (`$0.002`–`$0.015`) + **4 FREE remote MCP preview tools** covering token security verdicts & honeypot audits, 7-chain EVM onchain reads, US public-company SEC EDGAR data, and global Wikidata entity enrichment.
>
> **Dual Authentication:** Use a Bearer API key (`Authorization: Bearer <VERILEDGER_API_KEY>`) **or** pay per call via **[x402 v2](https://x402.org)** USDC on **Base Mainnet** (`eip155:8453`). Failed reads and invalid inputs are never charged.

- **Official MCP Registry ID:** `io.github.BlackCat-cyber-creator/x402-agent-hub` (`v2.0.0`)
- **Hosted Remote Streamable HTTP MCP:** `https://x402-agent-hub.x402-agent-hub.workers.dev/mcp` (`21` tools: `4` free previews + `17` paid)
- **OpenAPI 3.1 Spec:** `https://x402-agent-hub.x402-agent-hub.workers.dev/openapi.json` (`17` paid routes)
- **Static MCP Server Card:** `https://x402-agent-hub.x402-agent-hub.workers.dev/.well-known/mcp/server-card.json`

---

## Remote MCP Free Preview Tools (`$0`, no key or wallet required)

Available on the hosted `/mcp` endpoint (rate-limited):

| Tool | Limit | Summary |
| :--- | :---: | :--- |
| `get_catalog` | — | Live service catalog, pricing, free previews, and dual-auth instructions. |
| `preview_company_search` | 20/min/IP | Search US SEC EDGAR public companies (ticker, legal name, CIK, exchange). |
| `preview_entity_search` | 20/min/IP | Search global companies and notable people via Wikidata. |
| `preview_token_check` | 5/min/IP + daily cap | Free A–F token safety grade, 0–100 score, one-line rules verdict, and top risk flag (risk screen, not financial advice). |

## 17 Paid Tools (Available via HTTP, Remote `/mcp`, and Local Stdio MCP)

| Family | Tool | HTTP Route | Price | Summary |
| :--- | :--- | :--- | :---: | :--- |
| **Token Security** | `token_verdict` | `GET /v1/crypto/token-verdict` | `$0.015` | A–F grade, one-line verdict, plain-language take, full audit, shareable page & card image (7 EVM chains + Solana). |
| **Token Security** | `audit_crypto_token` | `POST /v1/crypto/token-audit` | `$0.010` | Rug/honeypot/tax/liquidity telemetry + V2 buy→sell swap simulation across 8 chains. |
| **Onchain Reads** | `chain_native_balance` | `GET /v1/chain/balance` | `$0.002` | Native coin balance (ETH, BNB, POL, AVAX) on 7 EVM chains. |
| **Onchain Reads** | `chain_token_balance` | `GET /v1/chain/token-balance` | `$0.002` | ERC-20 balance scaled by token decimals. |
| **Onchain Reads** | `chain_token_info` | `GET /v1/chain/token-info` | `$0.002` | ERC-20 name, symbol, decimals & total supply. |
| **Onchain Reads** | `chain_transaction_status` | `GET /v1/chain/tx` | `$0.002` | Status, confirmations, block time, value & all-in fee incl. L1 data fee. |
| **Onchain Reads** | `chain_address_info` | `GET /v1/chain/address-info` | `$0.003` | EOA vs EIP-7702 vs contract, nonce, balance & proxy implementation. |
| **Onchain Reads** | `chain_ens_resolve` | `GET /v1/chain/ens` | `$0.002` | ENS forward or reverse resolution. |
| **Onchain Reads** | `chain_portfolio` | `GET /v1/chain/portfolio` | `$0.005` | Native + USDC/USDT across 7 EVM chains with total stablecoin USD. |
| **SEC EDGAR** | `company_search` | `GET /v1/company/search` | `$0.002` | US public company ticker, legal name, exchange & CIK search. |
| **SEC EDGAR** | `company_profile` | `GET /v1/company/profile` | `$0.002` | Industry, exchanges, fiscal year end, address & latest 10-K/10-Q/8-K links. |
| **SEC EDGAR** | `company_financials` | `GET /v1/company/financials` | `$0.005` | Annual/quarterly XBRL revenue, income, EPS, FCF, balance sheet, margins & YoY growth. |
| **SEC EDGAR** | `company_filings` | `GET /v1/company/filings` | `$0.002` | Latest 10-K/10-Q/8-K/S-1 filings with item numbers & document links. |
| **SEC EDGAR** | `company_insider_trades` | `GET /v1/company/insider-trades` | `$0.005` | Parsed Form 4 insider buys/sells/awards, 10b5-1 flag & summary. |
| **Wikidata** | `entity_search` | `GET /v1/entity/search` | `$0.002` | Search companies & notable people with Wikidata Q-IDs. |
| **Wikidata** | `entity_company` | `GET /v1/entity/company` | `$0.003` | Global company enrichment by name, domain, or Q-ID (HQ, CEO, founders, headcount, LEI, socials). |
| **Wikidata** | `entity_person` | `GET /v1/entity/person` | `$0.003` | Notable-person executive profile (no family/residence data). |

### Tool safety annotations

Both the hosted `/mcp` endpoint (Option 1) and the local stdio server (Option 2) expose `title`, all four MCP annotation hints, and `structuredContent` on every tool:

| Tools | `readOnlyHint` | `destructiveHint` | `idempotentHint` | `openWorldHint` |
| :--- | :---: | :---: | :---: | :---: |
| `get_catalog` (free) | `true` | `false` | `true` | `false` (remote) / `true` (stdio) |
| Remote `preview_*` tools (free) | `true` | `false` | `true` | `true` |
| Every paid tool | `false` | `false` | `false` | `true` |

---

## Quick Setup

### Option 1 — Zero-Install Remote Streamable HTTP MCP (Cursor / Claude / Windsurf / VS Code)

```json
{
  "mcpServers": {
    "veriledger": {
      "url": "https://x402-agent-hub.x402-agent-hub.workers.dev/mcp"
    }
  }
}
```

The 4 free preview tools work immediately with zero credentials. For full paid tools, pass HTTP header `Authorization: Bearer <VERILEDGER_API_KEY>`, send x402 v2 headers / MCP `_meta["x402/payment"]`, or pass `paymentSignature`.

### Option 2 — Local `npx` Stdio MCP (18 tools: `get_catalog` + 17 paid)

```json
{
  "mcpServers": {
    "veriledger": {
      "command": "npx",
      "args": ["-y", "github:BlackCat-cyber-creator/x402-agent-hub-mcp"],
      "env": {
        "VERILEDGER_API_KEY": "optional_bearer_api_key",
        "X402_BUYER_PRIVATE_KEY": "0xOPTIONAL_SCOPED_BASE_USDC_KEY"
      }
    }
  }
}
```

### Option 3 — Install as an Agent Skill (`SKILL.md`)

```bash
npx skills add BlackCat-cyber-creator/x402-agent-hub-mcp
```

> **Security Tip:** If using x402 payments, always use a dedicated agent wallet funded with `$2`–`$5` USDC on **Base Mainnet** (`eip155:8453`) — never a primary wallet.

## Runnable Examples & Discovery Endpoints

See [`examples/`](./examples) for runnable no-wallet demos (`@x402/fetch`, AgentCash CLI, and remote MCP).

| Endpoint | Purpose |
| :--- | :--- |
| `https://x402-agent-hub.x402-agent-hub.workers.dev/` | Storefront HTML / JSON catalog (`17` paid APIs) |
| `https://x402-agent-hub.x402-agent-hub.workers.dev/mcp` | Stateless Streamable HTTP MCP (`21` tools: `4` free + `17` paid) |
| `https://x402-agent-hub.x402-agent-hub.workers.dev/openapi.json` | OpenAPI 3.1.0 spec (`x402` + `bearerAuth`) |
| `https://x402-agent-hub.x402-agent-hub.workers.dev/.well-known/mcp/server-card.json` | Static MCP Server Card |
| `https://x402-agent-hub.x402-agent-hub.workers.dev/.well-known/x402` | Canonical x402 v2 discovery document |
| `https://x402-agent-hub.x402-agent-hub.workers.dev/llms.txt` | Plain-text LLM routing guide |
