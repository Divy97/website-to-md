# @website-to-md/mcp

Local MCP server that lets a coding agent (Claude Code, Codex) pull a page
through your **logged-in browser session** and get back clean Markdown — for
pages a plain HTTP fetch can't read (auth walls, logged-in docs, JS SPAs).

It exposes one tool: **`capture_page(url)`**.

## How it works

```
Claude Code ──stdio──▶ apps/mcp ──ws://127.0.0.1:PORT──▶ extension ──▶ renders URL
            ◀─markdown─          ◀──────────────────────          in your session
```

The MCP server runs a **localhost** WebSocket server. The browser extension
connects to it (opt-in, in the popup). When the agent calls `capture_page`,
the server relays the URL to the extension, which opens the page in your
session, runs the capture engine, and returns Markdown.

## Setup

1. **Build:** `pnpm --filter @website-to-md/mcp build`
2. **Register with the agent** (Claude Code):
   ```bash
   claude mcp add website-to-md -- node /absolute/path/to/apps/mcp/dist/index.js
   ```
3. **Start it once** to read the token (it prints to stderr / the agent's MCP log):
   ```
   website-to-md MCP bridge is up.
     WebSocket : ws://127.0.0.1:8765
     Token     : 1a2b3c…
   ```
4. **Enable the bridge in the extension popup:** paste the port + token, toggle on.
5. Ask the agent to `capture_page("https://…")`.

## Security

- WebSocket server binds to **127.0.0.1 only**.
- Connections must present the **shared token** (else closed immediately).
- The token is generated once and persisted to `~/.website-to-md/bridge.json`
  so it's stable across restarts. Override with `WTM_BRIDGE_TOKEN` /
  `WTM_BRIDGE_PORT`.

The bridge can drive your authenticated browser, so treat the token like a
credential. The extension keeps the connection **off by default**.
