import { browser } from "wxt/browser";
import type { CaptureResponse } from "./messages";

const LOAD_TIMEOUT_MS = 30_000;
/** Give SPAs a moment to hydrate after the network goes idle. */
const SETTLE_MS = 1_500;
/** Retries for the content-script-not-ready race after load. */
const SEND_RETRIES = 5;
const SEND_RETRY_DELAY_MS = 400;

function delay(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Open `url` in a background tab in the user's session, capture it, then close
 * the tab. Used by the MCP bridge for agent-pull captures.
 */
export async function captureUrl(url: string): Promise<CaptureResponse> {
	let tabId: number | undefined;
	try {
		const tab = await browser.tabs.create({ url, active: false });
		tabId = tab.id;
		if (tabId === undefined) {
			return { ok: false, error: "Could not open a tab for the URL." };
		}

		await waitForComplete(tabId, LOAD_TIMEOUT_MS);
		await delay(SETTLE_MS);
		return await sendCapture(tabId);
	} catch (error) {
		return {
			ok: false,
			error: error instanceof Error ? error.message : String(error),
		};
	} finally {
		if (tabId !== undefined) {
			try {
				await browser.tabs.remove(tabId);
			} catch {
				// tab already gone — ignore
			}
		}
	}
}

async function sendCapture(tabId: number): Promise<CaptureResponse> {
	let lastError = "Could not reach the page.";
	for (let attempt = 0; attempt < SEND_RETRIES; attempt++) {
		try {
			return (await browser.tabs.sendMessage(tabId, {
				type: "CAPTURE_PAGE",
			})) as CaptureResponse;
		} catch (error) {
			lastError = error instanceof Error ? error.message : String(error);
			await delay(SEND_RETRY_DELAY_MS);
		}
	}
	return {
		ok: false,
		error: `${lastError} (the page may be restricted or blocked content scripts)`,
	};
}

/** Resolve once the tab finishes loading, or reject on timeout / early close. */
function waitForComplete(tabId: number, timeoutMs: number): Promise<void> {
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => {
			cleanup();
			reject(new Error("Page load timed out."));
		}, timeoutMs);

		function onUpdated(
			updatedTabId: number,
			changeInfo: { status?: string },
		): void {
			if (updatedTabId === tabId && changeInfo.status === "complete") {
				cleanup();
				resolve();
			}
		}

		function onRemoved(removedTabId: number): void {
			if (removedTabId === tabId) {
				cleanup();
				reject(new Error("Tab was closed before it finished loading."));
			}
		}

		function cleanup(): void {
			clearTimeout(timer);
			browser.tabs.onUpdated.removeListener(onUpdated);
			browser.tabs.onRemoved.removeListener(onRemoved);
		}

		browser.tabs.onUpdated.addListener(onUpdated);
		browser.tabs.onRemoved.addListener(onRemoved);

		// The tab may already be complete before listeners attached.
		browser.tabs
			.get(tabId)
			.then((tab) => {
				if (tab.status === "complete") {
					cleanup();
					resolve();
				}
			})
			.catch(() => {
				/* tab may not exist yet — listeners will handle it */
			});
	});
}
