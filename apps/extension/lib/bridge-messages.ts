/**
 * Wire protocol with the local MCP bridge (`@website-to-md/mcp`).
 * Mirrors `apps/mcp/src/protocol.ts`.
 */

/** Server → extension: capture this URL in the user's session. */
export interface CaptureRequestMessage {
	type: "capture";
	id: string;
	url: string;
}

/** Server → extension: handshake accepted. */
export interface WelcomeMessage {
	type: "welcome";
}

export interface PongMessage {
	type: "pong";
}

export type IncomingMessage =
	| CaptureRequestMessage
	| WelcomeMessage
	| PongMessage;

export function parseIncoming(raw: unknown): IncomingMessage | null {
	try {
		const text = typeof raw === "string" ? raw : String(raw);
		const value = JSON.parse(text) as { type?: unknown };
		if (typeof value?.type !== "string") return null;
		return value as IncomingMessage;
	} catch {
		return null;
	}
}
