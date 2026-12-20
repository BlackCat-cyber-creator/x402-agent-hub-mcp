# Example 3 - call the remote MCP server with plain Node

VeriLedger exposes MCP over Streamable HTTP at
`https://x402-agent-hub.x402-agent-hub.workers.dev/mcp`. This example drives it
with nothing but `fetch`: no SDK, no dependencies, Node 18+.

It makes three **free** calls and stops:

1. `initialize` - protocol handshake (`veriledger` `2.0.0`).
2. `tools/list` - how many tools exist (`21`: `4` free previews + `17` paid), and is `token_verdict` among them.
3. `tools/call` for `token_verdict` **without** credentials - the server
   answers `HTTP 200` with `isError: true`, `_meta["x402/payment-required"]`, and a text payload holding the 402 quote.

The point: an agent can discover the tool, try the 4 free preview tools (`get_catalog`, `preview_company_search`, `preview_entity_search`, `preview_token_check`), and read the price without a wallet.

## Run it

```bash
cd examples/03-mcp-tool
node verdict-via-mcp.mjs
```

Expected shape from VeriLedger v2.0.0:

```
MCP endpoint: https://x402-agent-hub.x402-agent-hub.workers.dev/mcp

initialize   HTTP 200  veriledger 2.0.0  protocol 2025-06-18

tools/list   HTTP 200  21 tools
token_verdict: present
  required args  token
  optional args  chain, paymentSignature

tools/call   token_verdict without paymentSignature   HTTP 200
  error  HTTP 402 Payment Required ($0.015 USDC on eip155:8453)
  howToPay
    Option 1 (Bearer API Key): Send HTTP header `Authorization: Bearer <VERILEDGER_API_KEY>`.
    Option 2 (x402 v2 Protocol Header / Meta): Send `PAYMENT-SIGNATURE` header or MCP `_meta["x402/payment"]`.
    Option 3 (Per-call tool arg): Pass base64 x402 payload in optional `paymentSignature` argument.
    (1 more option in the full string)
  decodes to  exact 15000 atomic USDC = $0.015 on eip155:8453, payTo 0x1721E9841257A34DbDBA407D4DBA3a727a02d072
```

Exit code `0`. Nothing was paid.

## Getting a paid result (documented, not run here)

### (i) Pass a Bearer API key

Send HTTP header `Authorization: Bearer <VERILEDGER_API_KEY>` on `POST /mcp`, or
set `VERILEDGER_API_KEY` when running the local stdio MCP server.

### (ii) Pass a `paymentSignature` you signed locally (or `_meta["x402/payment"]`)

Sign an x402 v2 exact-EVM payment for the requirements in
`paymentRequiredHeaderBase64` ($0.015 USDC on `eip155:8453`, `payTo`
`0x1721...d072`) on your own machine, base64-encode the payload, and pass it as
an argument (or via the `PAYMENT-SIGNATURE` header / MCP `_meta["x402/payment"]`):

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "tools/call",
  "params": {
    "name": "token_verdict",
    "arguments": {
      "token": "0x940181a94A35A4569E4529A3CDfB74e38FD98631",
      "chain": "base",
      "paymentSignature": "<base64 x402 payment payload>"
    }
  }
}
```

### (iii) Run the local stdio server with a key

```bash
X402_BUYER_PRIVATE_KEY=0xYOUR_DEDICATED_WALLET_KEY \
  npx -y github:BlackCat-cyber-creator/x402-agent-hub-mcp
```

(Or set `VERILEDGER_API_KEY` instead of `X402_BUYER_PRIVATE_KEY`.)

## Cost and safety

- `initialize`, `tools/list`, `get_catalog`, `preview_company_search`, `preview_entity_search`, and `preview_token_check` are free (the 3 remote `preview_*` tools are rate-limited).
- An unpaid `tools/call` for a paid tool costs $0 and returns the quote.
- The paid call is **$0.015 USDC** on Base. Use a dedicated wallet with
  `$2`-`$5` in it, never a main wallet.
- Never send a private key to the remote endpoint.
