# website-to-md — v1 Build Spec

## Why this exists

Cloud coding agents (Claude Code, Codex) can't read **session-gated pages** — auth walls,
logged-in dashboards, and JS-rendered SPAs. Server-side converters (Jina, Firecrawl,
Supermemory's markdowner) hit the same wall because they fetch from a stranger's server with
no session.

**Validated 2026-06-15:** WebFetch returned only the page title for a Stoplight API doc
(`jurnal-mekari.stoplight.io`). The same page, read through a real browser running the user's
session (`chrome-devtools-mcp` + Brave), yielded the complete OpenAPI definition.

This tool packages that capability into a **scoped, safe** form: capture a page in _your_
browser session and hand clean Markdown to the agent — without giving the agent broad control
of your browser.

## Scope

### In v1

1. **Manual mode** — keystroke captures the active tab → clean `.md` written straight into a
   repo folder the agent watches.
2. **Agent-pull mode** — a local MCP server exposes **one verb**, `capture_page(url)`, that
   Claude Code/Codex can call. It returns clean Markdown from a page rendered in your session.
3. **Smart extraction** — when the page is API docs with a fetchable source spec
   (Stoplight/Redoc/Swagger → OpenAPI JSON), grab the spec instead of scraping prose. Fall
   back to Readability + Turndown for everything else.
4. **Agent-ready output** — YAML frontmatter with provenance (`source_url`, `title`,
   `captured_at`).
5. **Chromium-first** — Chrome, Brave, Edge, Arc.

### Out of scope (deferred — do NOT build in v1)

- Firefox/Safari support (File System Access API is Chromium-only; revisit if asked).
- Optional LLM-filtering cleanup pass (Supermemory's idea — nice, not v1).
- Multi-page / doc-section stitching and batch crawl.
- Per-model token budgeting / trim-to-fit.
- Persistent memory layer (that's a different product).

## Architecture

One **capture engine** (extraction + conversion), reused by both modes.

```
                    ┌─────────────────────────────┐
   keystroke ─────▶ │  Extension (WXT, Chromium)  │ ──▶ .md into repo folder
                    │  - capture engine           │     (File System Access API)
   MCP capture ───▶ │  - Readability + Turndown   │
        ▲           │  - spec-grab rule           │ ──▶ clean markdown back to bridge
        │           └─────────────┬───────────────┘
        │                         │ ws://localhost:PORT
   Claude Code ◀── MCP server ◀───┘
   (capture_page)   (local, stdio to agent / WS to extension)
```

### The one decision that needs your call: MCP ↔ browser transport

- **Option A (recommended): extension + local WebSocket bridge.** The extension runs in your
  everyday browser (real session, all logins). The MCP server hosts `ws://localhost:PORT`; the
  extension connects as a client. `capture_page` → MCP → extension captures in your live
  session → returns md. **One capture engine, one codebase, no debug-port dance.** This is the
  product thesis. Cost: building the WS bridge + reconnect logic.
- **Option B (fallback): MCP drives its own CDP browser.** Scoped version of what we tested
  today. Lower effort for agent-pull, but it's a separate debug-profile browser (re-login
  needed) and shares only the conversion lib with the manual extension. Pick this only if the
  bridge proves too fiddly.

> Defaulting to **Option A** unless you say otherwise.

## Tech stack

- **WXT** — entrypoints, MV3, per-browser build. Handles manifest + `browser.*` polyfill.
- **@mozilla/readability** — main-content extraction.
- **Turndown** + **turndown-plugin-gfm** — HTML→Markdown with tables + fenced code.
- **MCP server** — TypeScript, stdio transport to the agent, `ws` for the extension bridge.

## Components (WXT layout)

```
entrypoints/
  background.ts        # keyboard command, orchestrates capture
  content.ts           # runs capture engine in the page (real DOM, real session)
  popup/               # minimal UI: pick repo folder, last-capture status
lib/
  capture.ts           # CORE: extraction + conversion pipeline
  spec-grab.ts         # detect Stoplight/OpenAPI; fetch source spec
  frontmatter.ts       # YAML provenance block
  fs.ts                # File System Access API: persist dir handle, write .md
mcp/
  server.ts            # MCP server: capture_page tool + WS bridge to extension
```

## Capture pipeline (`lib/capture.ts`)

1. If `spec-grab` detects an API-doc source (e.g. Stoplight node endpoint), fetch it
   same-origin (authenticated) and format the OpenAPI fragment → return. **Else:**
2. Clone `document`, run Readability → main content HTML.
3. Turndown (+ GFM) → Markdown. Preserve code-language hints; keep tables.
4. Prepend frontmatter. Return `{ markdown, title, url }`.

## Output format

```markdown
---
source_url: https://jurnal-mekari.stoplight.io/docs/jurnal-api/239a130f55429-...
title: Create Customer Credit Memo Refund
captured_at: 2026-06-15T00:00:00Z
---

# Create Customer Credit Memo Refund

...
```

## Open questions for divy (answer before coding)

1. **Transport:** confirm Option A (extension + WS bridge), or Option B?
2. **Repo folder convention:** default capture target — `./.agent/refs/`? `./context/`? something else?
3. **Filename scheme:** `<slug>.md`, or `<date>-<slug>.md`?
4. **Agent-pull priority:** ship manual mode first and add the MCP bridge after, or build both together?

```

```
