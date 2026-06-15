import { randomUUID } from "node:crypto";
import { type WebSocket, WebSocketServer } from "ws";
import { log } from "./log.js";
import { type CaptureResultMessage, parseClientMessage } from "./protocol.js";

const DEFAULT_CAPTURE_TIMEOUT_MS = 60_000;

interface PendingCapture {
	resolve: (result: CaptureResultMessage) => void;
	reject: (error: Error) => void;
	timer: ReturnType<typeof setTimeout>;
}

/**
 * Localhost WebSocket server that relays `capture_page` requests to the
 * extension and correlates the async results back to the awaiting MCP call.
 *
 * Security: bound to 127.0.0.1 and gated by a shared token. Only one
 * authenticated extension client is tracked at a time (the user's browser);
 * a newer connection supersedes an older one.
 */
export class Bridge {
	private server?: WebSocketServer;
	private client?: WebSocket;
	private readonly pending = new Map<string, PendingCapture>();

	constructor(
		private readonly port: number,
		private readonly token: string,
	) {}

	/** Start listening; resolves once the socket is bound. */
	start(): Promise<void> {
		return new Promise((resolve, reject) => {
			const server = new WebSocketServer({
				host: "127.0.0.1",
				port: this.port,
			});
			this.server = server;
			server.on("connection", (socket) => this.onConnection(socket));
			server.on("listening", () => {
				log(`bridge listening on ws://127.0.0.1:${this.port}`);
				resolve();
			});
			server.on("error", (error) => {
				log(`bridge server error: ${error.message}`);
				reject(error);
			});
		});
	}

	/** Stop the server and fail any in-flight captures. */
	async stop(): Promise<void> {
		for (const [, pending] of this.pending) {
			clearTimeout(pending.timer);
			pending.reject(new Error("bridge stopped"));
		}
		this.pending.clear();
		this.client = undefined;
		const server = this.server;
		if (!server) return;
		await new Promise<void>((resolve) => server.close(() => resolve()));
		this.server = undefined;
	}

	get connected(): boolean {
		return this.client?.readyState === this.client?.OPEN && !!this.client;
	}

	/** Ask the connected extension to capture `url`; resolves with its result. */
	capture(
		url: string,
		timeoutMs: number = DEFAULT_CAPTURE_TIMEOUT_MS,
	): Promise<CaptureResultMessage> {
		const client = this.client;
		if (!client || client.readyState !== client.OPEN) {
			return Promise.reject(
				new Error(
					"No browser extension connected. Open the website-to-md extension, enable the bridge, and confirm the port + token match.",
				),
			);
		}

		const id = randomUUID();
		return new Promise<CaptureResultMessage>((resolve, reject) => {
			const timer = setTimeout(() => {
				this.pending.delete(id);
				reject(
					new Error(`Capture timed out after ${Math.round(timeoutMs / 1000)}s`),
				);
			}, timeoutMs);
			this.pending.set(id, { resolve, reject, timer });
			client.send(JSON.stringify({ type: "capture", id, url }));
		});
	}

	private onConnection(socket: WebSocket): void {
		let authed = false;

		socket.on("message", (data) => {
			const message = parseClientMessage(data.toString());
			if (!message) return;

			if (!authed) {
				if (message.type === "hello" && message.token === this.token) {
					authed = true;
					this.client = socket;
					log("extension connected");
					socket.send(JSON.stringify({ type: "welcome" }));
				} else {
					log("rejected connection (bad or missing token)");
					socket.close(1008, "unauthorized");
				}
				return;
			}

			if (message.type === "result") {
				this.resolveCapture(message);
			} else if (message.type === "ping") {
				socket.send(JSON.stringify({ type: "pong" }));
			}
		});

		socket.on("close", () => {
			if (this.client === socket) {
				this.client = undefined;
				log("extension disconnected");
			}
		});

		socket.on("error", (error) => {
			log(`client socket error: ${error.message}`);
		});
	}

	private resolveCapture(message: CaptureResultMessage): void {
		const pending = this.pending.get(message.id);
		if (!pending) return;
		clearTimeout(pending.timer);
		this.pending.delete(message.id);
		if (message.ok) {
			pending.resolve(message);
		} else {
			pending.reject(new Error(message.error ?? "capture failed"));
		}
	}
}
