import { afterEach, describe, expect, it } from "vitest";
import { WebSocket } from "ws";
import { Bridge } from "../src/bridge.js";

const TOKEN = "test-token";
let nextPort = 8790;

function freshPort(): number {
	nextPort += 1;
	return nextPort;
}

function open(port: number): Promise<WebSocket> {
	const socket = new WebSocket(`ws://127.0.0.1:${port}`);
	return new Promise((resolve, reject) => {
		socket.on("open", () => resolve(socket));
		socket.on("error", reject);
	});
}

describe("Bridge", () => {
	let bridge: Bridge | undefined;

	afterEach(async () => {
		await bridge?.stop();
		bridge = undefined;
	});

	it("rejects capture when no extension is connected", async () => {
		const port = freshPort();
		bridge = new Bridge(port, TOKEN);
		await bridge.start();

		await expect(bridge.capture("https://x.test", 500)).rejects.toThrow(
			/no browser extension connected/i,
		);
	});

	it("round-trips a capture through an authenticated client", async () => {
		const port = freshPort();
		bridge = new Bridge(port, TOKEN);
		await bridge.start();

		const client = await open(port);
		client.on("message", (raw) => {
			const msg = JSON.parse(raw.toString());
			if (msg.type === "capture") {
				client.send(
					JSON.stringify({
						type: "result",
						id: msg.id,
						ok: true,
						markdown: "# Hi",
						title: "Hi",
						url: msg.url,
						source: "readability",
					}),
				);
			}
		});
		client.send(JSON.stringify({ type: "hello", token: TOKEN }));
		await new Promise((r) => setTimeout(r, 50));

		const result = await bridge.capture("https://x.test", 2000);
		expect(result.markdown).toBe("# Hi");
		expect(result.source).toBe("readability");
		client.close();
	});

	it("relays a capture failure as a rejection", async () => {
		const port = freshPort();
		bridge = new Bridge(port, TOKEN);
		await bridge.start();

		const client = await open(port);
		client.on("message", (raw) => {
			const msg = JSON.parse(raw.toString());
			if (msg.type === "capture") {
				client.send(
					JSON.stringify({
						type: "result",
						id: msg.id,
						ok: false,
						error: "boom",
					}),
				);
			}
		});
		client.send(JSON.stringify({ type: "hello", token: TOKEN }));
		await new Promise((r) => setTimeout(r, 50));

		await expect(bridge.capture("https://x.test", 2000)).rejects.toThrow(
			"boom",
		);
		client.close();
	});

	it("closes a client that sends a bad token", async () => {
		const port = freshPort();
		bridge = new Bridge(port, TOKEN);
		await bridge.start();

		const client = await open(port);
		const closed = new Promise<number>((resolve) => {
			client.on("close", (code) => resolve(code));
		});
		client.send(JSON.stringify({ type: "hello", token: "wrong" }));

		expect(await closed).toBe(1008);
	});
});
