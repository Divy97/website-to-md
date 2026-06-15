import {
	type BridgeStatus,
	connectBridge,
	disconnectBridge,
	getBridgeStatus,
} from "@/lib/bridge-client";
import { getBridgeSettings } from "@/lib/bridge-settings";
import { captureUrl } from "@/lib/capture-tab";

const KEEPALIVE_ALARM = "wtm-bridge-keepalive";

/** Read settings and (re)connect or disconnect the bridge accordingly. */
async function syncBridge(): Promise<void> {
	const settings = await getBridgeSettings();
	if (settings.enabled && settings.token) {
		connectBridge(settings, captureUrl);
	} else {
		disconnectBridge();
	}
}

interface ControlMessage {
	type: "BRIDGE_SYNC" | "BRIDGE_STATUS";
}

function isControlMessage(value: unknown): value is ControlMessage {
	const type = (value as ControlMessage | undefined)?.type;
	return type === "BRIDGE_SYNC" || type === "BRIDGE_STATUS";
}

export default defineBackground(() => {
	// The MCP agent-pull bridge: a WebSocket client to the local MCP server.
	// Default-off; the popup toggles it on and supplies port + token.

	browser.runtime.onStartup.addListener(() => void syncBridge());
	browser.runtime.onInstalled.addListener(() => void syncBridge());

	// Popup control + status.
	browser.runtime.onMessage.addListener(
		(
			message: unknown,
			_sender,
			sendResponse: (status: BridgeStatus) => void,
		) => {
			if (!isControlMessage(message)) return undefined;
			if (message.type === "BRIDGE_SYNC") {
				syncBridge().then(() => sendResponse(getBridgeStatus()));
				return true; // async response
			}
			sendResponse(getBridgeStatus());
			return undefined;
		},
	);

	// Periodically wake the service worker to keep / restore the connection.
	browser.alarms.create(KEEPALIVE_ALARM, { periodInMinutes: 0.5 });
	browser.alarms.onAlarm.addListener((alarm) => {
		if (alarm.name === KEEPALIVE_ALARM) void syncBridge();
	});

	// Connect immediately on worker start (covers wake-from-event).
	void syncBridge();
});
