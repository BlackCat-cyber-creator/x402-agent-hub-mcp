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
export {};
