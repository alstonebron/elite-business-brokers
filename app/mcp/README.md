# Elite Business Brokers — Calculator (OpenAI App / MCP)

Same math as the website, exposed as MCP tools for ChatGPT Apps and any MCP client.

## Tools
- `calculate_valuation` — SDE × blended multiple → range, seller net, margin benchmark, buyer figures
- `buyer_affordability` — reverse: cash + terms + target DSCR → max price you can service
- `working_capital` — working capital, current ratio, quick ratio
- `list_industries` — categories, multiples/bands, value drivers

## Run locally
```bash
node server.mjs          # stdio transport (local dev / desktop clients)
node server.mjs http     # HTTP transport (POST /mcp JSON-RPC, GET /health) — PORT env, default 8787
node test.mjs            # stdio handshake + live tool-call proof
node test-http.mjs       # HTTP handshake + buying-power proof
```

## Deploy for ChatGPT Apps
OpenAI Apps are remote MCP servers (HTTPS). Deploy this folder to any Node host
(e.g. a small VPS / Fly / Railway) running `node server.mjs http` behind HTTPS
(set PORT to the host's port), then submit the `https://…/mcp` URL in
the ChatGPT app-publishing flow (developer mode testing first, then directory
submission). `engine.mjs` is a byte-copy of the site engine
(`../calc/calculator.js`) — keep them in sync when the math changes; the test
in the repo root (`node ../calc/calculator.v2.test.mjs`) covers the math.

## Notes
- No auth, no storage, no keys: the tools are pure calculators on caller inputs.
- Estimates are labeled as such in every tool description (app-review friendly).
- Lead capture stays on the website; the app can deep-link there for the report.
