import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { log } from "./log.js";

const CONFIG_DIR = join(homedir(), ".website-to-md");
const CONFIG_FILE = join(CONFIG_DIR, "bridge.json");
const DEFAULT_PORT = 8765;

export interface BridgeConfig {
	port: number;
	token: string;
}

/**
 * Resolve the bridge port and shared token, in precedence order:
 *   1. env (`WTM_BRIDGE_PORT` / `WTM_BRIDGE_TOKEN`)
 *   2. persisted `~/.website-to-md/bridge.json`
 *   3. defaults (port 8765, freshly generated token)
 *
 * The resolved values are written back so the token stays stable across
 * restarts — the user pastes it into the extension popup once.
 */
export function loadConfig(): BridgeConfig {
	const stored = readStored();

	const envPort = process.env.WTM_BRIDGE_PORT
		? Number(process.env.WTM_BRIDGE_PORT)
		: undefined;
	const port =
		envPort && Number.isFinite(envPort)
			? envPort
			: (stored.port ?? DEFAULT_PORT);
	const token = process.env.WTM_BRIDGE_TOKEN ?? stored.token ?? randomUUID();

	persist({ port, token });
	return { port, token };
}

function readStored(): Partial<BridgeConfig> {
	if (!existsSync(CONFIG_FILE)) return {};
	try {
		return JSON.parse(
			readFileSync(CONFIG_FILE, "utf8"),
		) as Partial<BridgeConfig>;
	} catch {
		return {};
	}
}

function persist(config: BridgeConfig): void {
	try {
		mkdirSync(CONFIG_DIR, { recursive: true });
		writeFileSync(CONFIG_FILE, `${JSON.stringify(config, null, 2)}\n`);
	} catch (error) {
		log(`could not persist config: ${errMessage(error)}`);
	}
}

function errMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}
