---
name: veriledger
description: Verified Financial & Onchain Intelligence via VeriLedger (v2.0): token security verdicts (A-F grade, shareable card) & honeypot/tax/liquidity audits with live V2 buy/sell swap simulation across 8 chains, 7-chain EVM onchain reads (balances, token info, tx status, contract/proxy detection, ENS, multichain portfolio), US public-company SEC EDGAR data (search, profiles, XBRL financials, filings, Form 4 insider trades), and global Wikidata entity enrichment (company/person). Remote /mcp offers 4 free rate-limited preview tools; all 17 paid endpoints accept Bearer API keys or x402 v2 Base USDC ($0.002-$0.015, failed reads free).
---

# VeriLedger Skill (`v2.0.0`)

Verified Financial & Onchain Intelligence across **4 families (`17` paid APIs + `4` free remote MCP previews)**.

- **Gateway Origin:** `https://x402-agent-hub.x402-agent-hub.workers.dev`
- **Remote Streamable HTTP MCP:** `https://x402-agent-hub.x402-agent-hub.workers.dev/mcp` (`21` tools)
- **OpenAPI 3.1 Spec:** `https://x402-agent-hub.x402-agent-hub.workers.dev/openapi.json`
- **Dual Auth:** `Authorization: Bearer <VERILEDGER_API_KEY>` **or** x402 v2 USDC on Base Mainnet (`eip155:8453`). Failed reads and invalid inputs are never charged.

## Free Remote MCP Preview Tools (at `/mcp`, no key or wallet required)

- `get_catalog`: Full catalog, pricing, free previews, and dual-auth options.
- `preview_company_search` (20/min/IP): US SEC EDGAR company ticker/CIK search.
- `preview_entity_search` (20/min/IP): Global Wikidata company/person search.
- `preview_token_check` (5/min/IP + daily cap): Free A–F token safety grade, score, one-line rules verdict, and top risk flag (automated risk screen, not financial advice).

## Token Security API (failed calls never charged)

| MCP Tool | HTTP | Price | Input / Query |
| :--- | :--- | :---: | :--- |
| `token_verdict` | `GET /v1/crypto/token-verdict` | `$0.015` | `token` (0x address or Solana mint), optional `chain=base\|ethereum\|bsc\|arbitrum\|optimism\|polygon\|avalanche\|solana` |
| `audit_crypto_token` | `POST /v1/crypto/token-audit` | `$0.010` | JSON `{ "tokenAddress": "0x...", "chain": "base", "intendedOrderUsd": 2500 }` |

## Onchain Read API (`$0.002`–`$0.005`, failed reads never charged)

Chains: `base` (default), `ethereum`, `arbitrum`, `optimism`, `polygon`, `bsc`, `avalanche`.

| MCP Tool | HTTP | Price | Query |
| :--- | :--- | :---: | :--- |
| `chain_native_balance` | `GET /v1/chain/balance` | `$0.002` | `chain`, `address` |
| `chain_token_balance` | `GET /v1/chain/token-balance` | `$0.002` | `chain`, `address`, `token` |
| `chain_token_info` | `GET /v1/chain/token-info` | `$0.002` | `chain`, `token` |
| `chain_transaction_status` | `GET /v1/chain/tx` | `$0.002` | `chain`, `hash` |
| `chain_address_info` | `GET /v1/chain/address-info` | `$0.003` | `chain`, `address` |
| `chain_ens_resolve` | `GET /v1/chain/ens` | `$0.002` | `name` **or** `address` |
| `chain_portfolio` | `GET /v1/chain/portfolio` | `$0.005` | `address`, optional `chains=base,arbitrum` |

## Company Data API — SEC EDGAR (`$0.002`–`$0.005`, failed lookups never charged)

| MCP Tool | HTTP | Price | Query |
| :--- | :--- | :---: | :--- |
| `company_search` | `GET /v1/company/search` | `$0.002` | `q`, optional `limit` |
| `company_profile` | `GET /v1/company/profile` | `$0.002` | `ticker` or `cik` |
| `company_financials` | `GET /v1/company/financials` | `$0.005` | `ticker`/`cik`, optional `period=annual\|quarterly`, `limit` |
| `company_filings` | `GET /v1/company/filings` | `$0.002` | `ticker`/`cik`, optional `form=10-K,8-K`, `since=YYYY-MM-DD`, `limit` |
| `company_insider_trades` | `GET /v1/company/insider-trades` | `$0.005` | `ticker`/`cik`, optional `limit` |

## Entity Enrichment API — Wikidata (`$0.002`–`$0.003`, failed lookups never charged)

| MCP Tool | HTTP | Price | Query |
| :--- | :--- | :---: | :--- |
| `entity_search` | `GET /v1/entity/search` | `$0.002` | `q`, optional `type=company\|person\|any`, `limit` |
| `entity_company` | `GET /v1/entity/company` | `$0.003` | `name`, `domain` (e.g. `stripe.com`) or `id` (Wikidata Q-ID) |
| `entity_person` | `GET /v1/entity/person` | `$0.003` | `name` or `id` |

## How Agents Connect & Pay

- **Remote Streamable HTTP MCP:** `https://x402-agent-hub.x402-agent-hub.workers.dev/mcp` (free previews need no auth; paid tools accept `Authorization: Bearer <key>`, `PAYMENT-SIGNATURE`, `_meta["x402/payment"]`, or `paymentSignature`).
- **Local Stdio MCP:** `npx -y github:BlackCat-cyber-creator/x402-agent-hub-mcp` with `VERILEDGER_API_KEY` or `X402_BUYER_PRIVATE_KEY`.
- **Direct HTTP:** `curl -H "Authorization: Bearer <KEY>" https://x402-agent-hub.x402-agent-hub.workers.dev/v1/company/financials?ticker=NVDA` or `npx --yes agentcash fetch ...`.
