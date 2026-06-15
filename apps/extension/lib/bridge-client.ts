import { type IncomingMessage, parseIncoming } from "./bridge-messages";
import type { BridgeSettings } from "./bridge-settings";
import type { CaptureResponse } from "./messages";

type CaptureHandler = (url: string) => Promise<CaptureResponse>;

export interface BridgeStatus {
	enabled: boolean;
	connected: boolean;
	lastError?: string;
}

const HEARTBEAT_MS = 20_000;
const MAX_RECONNECT_MS = 30_000;

// Module-level singleton state. In an MV3 service worker these globals reset
// when the worker is torn down; `sync()` in the background re-establishes them.
let socket: WebSocket | null = null;
let desired: BridgeSettings | null = null;
let handler: CaptureHandler | null = null;
let lastError: string | undefined;
let reconnectDelay = 1_000;
let heartbeat: ReturnType<typeof setInterval> | null = null;

export function getBridgeStatus(): BridgeStatus {
	return {
		enabled: Boolean(desired?.enabled),
		connected: socket?.readyState === WebSocket.OPEN,
		lastError,
	};
}

/** Connect (or stay connected) using `settings`; idempotent. */
export function connectBridge(
	settings: BridgeSettings,
	captureHandler: CaptureHandler,
): void {
	desired = settings;
	handler = captureHandler;
	if (
		socket &&
		(socket.readyState === WebSocket.OPEN ||
			socket.readyState === WebSocket.CONNECTING)
	) {
		return;
	}
	openSocket();
}

export function disconnectBridge(): void {
	desired = null;
	stopHeartbeat();
	if (socket) {
		try {
			socket.close();
		} catch {
			// ignore
		}
		socket = null;
	}
}

function openSocket(): void {
	if (!desired?.enabled || !desired.token) return;
	const { port, token } = desired;

	let ws: WebSocket;
	try {
		ws = new WebSocket(`ws://127.0.0.1:${port}`);
	} catch (error) {
		lastError = error instanceof Error ? error.message : String(error);
		scheduleReconnect();
		return;
	}
	socket = ws;

	ws.onopen = () => {
		reconnectDelay = 1_000;
		lastError = undefined;
		ws.send(JSON.stringify({ type: "hello", token }));
		startHeartbeat();
	};
	ws.onmessage = (event) => {
		void handleMessage(parseIncoming(event.data));
	};
	ws.onerror = () => {
		lastError = "Could not reach the bridge (is the MCP server running?).";
	};
	ws.onclose = () => {
		if (socket === ws) socket = null;
		stopHeartbeat();
		if (desired?.enabled) scheduleReconnect();
	};
}

function scheduleReconnect(): void {
	if (!desired?.enabled) return;
	const wait = reconnectDelay;
	reconnectDelay = Math.min(reconnectDelay * 2, MAX_RECONNECT_MS);
	setTimeout(() => {
		if (desired?.enabled && !socket) openSocket();
	}, wait);
}

function startHeartbeat(): void {
	stopHeartbeat();
	// Periodic traffic keeps the MV3 service worker alive while connected.
	heartbeat = setInterval(() => {
		if (socket?.readyState === WebSocket.OPEN) {
			socket.send(JSON.stringify({ type: "ping" }));
		}
	}, HEARTBEAT_MS);
}

function stopHeartbeat(): void {
	if (heartbeat) {
		clearInterval(heartbeat);
		heartbeat = null;
	}
}

async function handleMessage(message: IncomingMessage | null): Promise<void> {
	if (message?.type !== "capture" || !handler) return;
	const { id, url } = message;

	let result: CaptureResponse;
	try {
		result = await handler(url);
	} catch (error) {
		result = {
			ok: false,
			error: error instanceof Error ? error.message : String(error),
		};
	}
	if (socket?.readyState === WebSocket.OPEN) {
		socket.send(JSON.stringify({ type: "result", id, ...result }));
	}
}
