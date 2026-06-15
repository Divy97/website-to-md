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

## Decisions (locked 2026-06-15)

| # | Decision | Choice |
|---|----------|--------|
| 1 | MCP ↔ browser transport | **Option A** — extension + local WS bridge (target; uses your everyday logged-in browser). Option B (CDP) is fallback only. |
| 2 | Default capture folder | **`./.agent/refs/`** |
| 3 | Filename scheme | **`<slug>.md`** — overwrite on re-capture (always-latest, self-deduping); timestamp lives in frontmatter. |
| 4 | Sequencing | **Manual mode first**, MCP agent-pull bridge second. |

Manual-first means the transport choice (A/B) is **not** on the critical path yet — the shared
capture engine is identical either way, so it's being built first.

## Status (2026-06-16)

- ✅ **Milestone 1 — capture engine** (`packages/capture`): Readability + Turndown(+GFM), OpenAPI
  spec-grab (Stoplight adapter), YAML frontmatter. Merged.
- ✅ **Milestone 2 — manual mode** (`apps/extension`): keystroke / popup → `.agent/refs/<slug>.md`
  via the File System Access API. Merged.
- ✅ **Milestone 3 — agent-pull bridge** (`apps/mcp`): one MCP tool, `capture_page(url)`, over a
  **localhost, token-gated** WebSocket to the extension (Transport Option A). Background opens the
  URL in the user's session, captures, returns Markdown. End-to-end round-trip verified headless;
  in-browser run pending an unpacked load.

## Scope

### In v1

1. **Manual mode** — keystroke captures the active tab → clean `.md` written into `./.agent/refs/`.
2. **Agent-pull mode** — a local MCP server exposes **one verb**, `capture_page(url)`, that
   Claude Code/Codex can call. Returns clean Markdown from a page rendered in your session.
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

One **capture engine** (`packages/capture`), reused by both modes.

```
                    ┌─────────────────────────────┐
   keystroke ─────▶ │  apps/extension (WXT/React) │ ──▶ .md into ./.agent/refs/
                    │   imports packages/capture  │     (File System Access API)
   MCP capture ───▶ │   - Readability + Turndown  │
        ▲           │   - spec-grab adapters      │ ──▶ clean markdown back to bridge
        │           └─────────────┬───────────────┘
        │                         │ ws://localhost:PORT  (Option A)
   Claude Code ◀── apps/mcp ◀─────┘
   (capture_page)   (stdio to agent / WS to extension)
```

## Monorepo layout (scaffolded via better-t-stack — turborepo + pnpm + biome)

```
apps/
  extension/                WXT + React 19 (Chromium-first)
    entrypoints/
      background.ts         # keyboard command, orchestrates capture
      content.ts            # runs capture engine in the page (real session)
      popup/                # React: pick repo folder, last-capture status
    wxt.config.ts
  mcp/                      # capture_page MCP server + localhost WS bridge (built)
    src/
      index.ts              # MCP server (stdio): registers capture_page
      bridge.ts             # WS server, token auth, request/response correlation
      config.ts             # port + token (env / ~/.website-to-md/bridge.json)
      protocol.ts           # wire message types
packages/
  capture/                  # shared capture engine (built)
    src/
      index.ts              # public API
      capture.ts            # orchestration
      readability.ts        # Readability extract + Turndown(+GFM) convert
      spec-grab.ts          # SpecAdapter interface + registry + fallback
      adapters/stoplight.ts # Stoplight → OpenAPI node fetch
      openapi.ts            # OpenAPI operation fragment → markdown
      frontmatter.ts        # YAML provenance + slugify
      types.ts
  config/                   # shared tsconfig base (from scaffold)
```

> Note: BTS's `mcp` addon was dropped — it only wires existing third-party MCP servers into an
> agent config; it does not scaffold a custom server. `apps/mcp` is hand-built.

## Capture pipeline (`packages/capture`)

1. Run registered **spec adapters** against `{location, document}`. If one matches (e.g.
   Stoplight), fetch the source spec **same-origin** (authenticated) and format via
   `openapi.ts`. **Else:**
2. Clone `document`, run Readability → main content HTML.
3. Turndown (+ GFM) → Markdown. Preserve code-language hints; keep tables.
4. Prepend frontmatter. Return `{ markdown, title, url, source }`.

Engine takes an injectable context (`document`, `location`, `fetch`, `now`) so pure logic is
unit-testable without a real browser.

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
