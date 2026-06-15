import { browser } from "wxt/browser";

/** User-controlled bridge connection settings, persisted in chrome.storage.local. */
export interface BridgeSettings {
	enabled: boolean;
	port: number;
	token: string;
}

const STORAGE_KEY = "bridge";

export const DEFAULT_BRIDGE_SETTINGS: BridgeSettings = {
	enabled: false,
	port: 8765,
	token: "",
};

export async function getBridgeSettings(): Promise<BridgeSettings> {
	const stored = await browser.storage.local.get(STORAGE_KEY);
	const value = stored[STORAGE_KEY] as Partial<BridgeSettings> | undefined;
	return { ...DEFAULT_BRIDGE_SETTINGS, ...value };
}

export async function setBridgeSettings(
	patch: Partial<BridgeSettings>,
): Promise<BridgeSettings> {
	const next = { ...(await getBridgeSettings()), ...patch };
	await browser.storage.local.set({ [STORAGE_KEY]: next });
	return next;
}
