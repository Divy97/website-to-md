#!/usr/bin/env node
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { Bridge } from "./bridge.js";
import { loadConfig } from "./config.js";
import { log } from "./log.js";

const { port, token } = loadConfig();
const bridge = new Bridge(port, token);

const server = new McpServer({ name: "website-to-md", version: "0.1.0" });

server.registerTool(
	"capture_page",
	{
		title: "Capture page as Markdown",
		description:
			"Render a URL in the user's logged-in browser session (via the website-to-md extension) and return it as clean Markdown. Use this for pages a plain HTTP fetch cannot read: auth-walled dashboards, logged-in documentation, and JavaScript-rendered SPAs. Returns Markdown with YAML frontmatter (source_url, title, captured_at).",
		inputSchema: {
			url: z
				.string()
				.url()
				.describe("Absolute URL to capture, e.g. https://app.example.com/docs"),
		},
	},
	async ({ url }) => {
		try {
			const result = await bridge.capture(url);
			return { content: [{ type: "text", text: result.markdown ?? "" }] };
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			return { content: [{ type: "text", text: message }], isError: true };
		}
	},
);

async function main(): Promise<void> {
	await bridge.start();

	log("");
	log("website-to-md MCP bridge is up.");
	log(`  WebSocket : ws://127.0.0.1:${port}`);
	log(`  Token     : ${token}`);
	log(
		"  Next: open the website-to-md extension popup, paste the port + token,",
	);
	log("        and enable the bridge. Then call capture_page(url).");
	log("");

	const transport = new StdioServerTransport();
	await server.connect(transport);
	log("MCP server ready (stdio).");
}

main().catch((error) => {
	log(`fatal: ${error instanceof Error ? error.message : String(error)}`);
	process.exit(1);
});
