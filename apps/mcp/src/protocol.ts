/**
 * Wire protocol between the MCP server (WebSocket server) and the browser
 * extension (WebSocket client). All messages are JSON objects with a `type`.
 */

/** Client → server: first message after connecting; authenticates the client. */
export interface HelloMessage {
	type: "hello";
	token: string;
}

/** Server → client: a request to capture a URL in the user's session. */
export interface CaptureRequestMessage {
	type: "capture";
	id: string;
	url: string;
}

/** Client → server: the result of a capture request. */
export interface CaptureResultMessage {
	type: "result";
	id: string;
	ok: boolean;
	markdown?: string;
	title?: string;
	url?: string;
	source?: string;
	error?: string;
}

/** Liveness ping (either direction); keeps the MV3 service worker awake. */
export interface PingMessage {
	type: "ping";
}

export interface PongMessage {
	type: "pong";
}

export type ClientMessage =
	| HelloMessage
	| CaptureResultMessage
	| PingMessage
	| PongMessage;

export function parseClientMessage(raw: string): ClientMessage | null {
	try {
		const value = JSON.parse(raw) as { type?: unknown };
		if (typeof value?.type !== "string") return null;
		return value as ClientMessage;
	} catch {
		return null;
	}
}
