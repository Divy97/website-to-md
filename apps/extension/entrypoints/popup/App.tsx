import { slugify } from "@website-to-md/capture";
import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import {
	type BridgeSettings,
	DEFAULT_BRIDGE_SETTINGS,
	getBridgeSettings,
	setBridgeSettings,
} from "@/lib/bridge-settings";
import { loadRepoHandle, saveRepoHandle } from "@/lib/folder-store";
import type { CaptureResponse } from "@/lib/messages";
import { ensurePermission, writeMarkdown } from "@/lib/write";
import "./App.css";

interface BridgeStatus {
	enabled: boolean;
	connected: boolean;
	lastError?: string;
}

function errMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

function App() {
	const [folderName, setFolderName] = useState<string | null>(null);
	const [status, setStatus] = useState("");
	const [busy, setBusy] = useState(false);

	const [bridge, setBridge] = useState<BridgeSettings>(DEFAULT_BRIDGE_SETTINGS);
	const [bridgeStatus, setBridgeStatus] = useState<BridgeStatus | null>(null);
	const [bridgeMsg, setBridgeMsg] = useState("");

	useEffect(() => {
		loadRepoHandle()
			.then((handle) => setFolderName(handle?.name ?? null))
			.catch(() => {});
		getBridgeSettings()
			.then(setBridge)
			.catch(() => {});
		browser.runtime
			.sendMessage({ type: "BRIDGE_STATUS" })
			.then((value) => setBridgeStatus(value as BridgeStatus))
			.catch(() => {});
	}, []);

	async function chooseFolder() {
		try {
			const root = await window.showDirectoryPicker({ mode: "readwrite" });
			await saveRepoHandle(root);
			setFolderName(root.name);
			setStatus(`Folder set — captures go to ${root.name}/.agent/refs/`);
		} catch (error) {
			if ((error as DOMException)?.name !== "AbortError")
				setStatus(errMessage(error));
		}
	}

	async function captureTab() {
		setBusy(true);
		setStatus("Capturing…");
		try {
			const root = await loadRepoHandle();
			if (!root) {
				setStatus("Choose a folder first.");
				return;
			}
			if (!(await ensurePermission(root))) {
				setStatus("Folder permission denied.");
				return;
			}

			const [tab] = await browser.tabs.query({
				active: true,
				currentWindow: true,
			});
			if (!tab?.id) {
				setStatus("No active tab.");
				return;
			}

			let response: CaptureResponse;
			try {
				response = (await browser.tabs.sendMessage(tab.id, {
					type: "CAPTURE_PAGE",
				})) as CaptureResponse;
			} catch {
				setStatus(
					"Can't reach this page — reload the tab and retry (restricted pages can't be captured).",
				);
				return;
			}

			if (!response.ok) {
				setStatus(`Capture failed: ${response.error}`);
				return;
			}

			const filename = `${slugify(response.title || "untitled")}.md`;
			const path = await writeMarkdown(root, filename, response.markdown);
			setStatus(
				`Saved ${path} · ${response.source} · ${response.markdown.length.toLocaleString()} chars`,
			);
		} catch (error) {
			setStatus(errMessage(error));
		} finally {
			setBusy(false);
		}
	}

	async function saveBridge() {
		try {
			const next = await setBridgeSettings({
				enabled: bridge.enabled,
				port: bridge.port,
				token: bridge.token.trim(),
			});
			setBridge(next);
			const status = (await browser.runtime.sendMessage({
				type: "BRIDGE_SYNC",
			})) as BridgeStatus;
			setBridgeStatus(status);
			if (!next.enabled) setBridgeMsg("Bridge off.");
			else if (!next.token)
				setBridgeMsg("Enter the token from the MCP server.");
			else setBridgeMsg(status.connected ? "Connected." : "Connecting…");
		} catch (error) {
			setBridgeMsg(errMessage(error));
		}
	}

	const connected = bridgeStatus?.connected ?? false;

	return (
		<main className="wtm">
			<h1>website → md</h1>

			<section className="row">
				<span className="label">Repo folder</span>
				<span className="value">
					{folderName ? `${folderName}/.agent/refs` : "Not set"}
				</span>
			</section>

			<div className="actions">
				<button type="button" onClick={chooseFolder}>
					{folderName ? "Change folder" : "Choose folder"}
				</button>
				<button
					type="button"
					className="primary"
					onClick={captureTab}
					disabled={!folderName || busy}
				>
					{busy ? "Capturing…" : "Capture this tab"}
				</button>
			</div>

			{status && <p className="status">{status}</p>}

			<hr className="divider" />

			<section className="row">
				<span className="label">
					<span className={`dot ${connected ? "on" : "off"}`} />
					Agent bridge (MCP){connected ? " — connected" : ""}
				</span>
			</section>

			<label className="toggle" htmlFor="bridge-enabled">
				<input
					id="bridge-enabled"
					type="checkbox"
					checked={bridge.enabled}
					onChange={(e) => setBridge({ ...bridge, enabled: e.target.checked })}
				/>
				Enable bridge
			</label>

			<div className="field">
				<label className="label" htmlFor="bridge-port">
					Port
				</label>
				<input
					id="bridge-port"
					type="number"
					value={bridge.port}
					onChange={(e) =>
						setBridge({ ...bridge, port: Number(e.target.value) || 0 })
					}
				/>
			</div>

			<div className="field">
				<label className="label" htmlFor="bridge-token">
					Token
				</label>
				<input
					id="bridge-token"
					type="password"
					placeholder="from the MCP server log"
					value={bridge.token}
					onChange={(e) => setBridge({ ...bridge, token: e.target.value })}
				/>
			</div>

			<div className="actions">
				<button type="button" className="primary" onClick={saveBridge}>
					Save & connect
				</button>
			</div>

			{bridgeMsg && <p className="status">{bridgeMsg}</p>}
		</main>
	);
}

export default App;
