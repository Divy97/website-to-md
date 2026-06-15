import { slugify } from "@website-to-md/capture";
import { useEffect, useState } from "react";
import { browser } from "wxt/browser";
import { loadRepoHandle, saveRepoHandle } from "@/lib/folder-store";
import type { CaptureResponse } from "@/lib/messages";
import { ensurePermission, writeMarkdown } from "@/lib/write";
import "./App.css";

function errMessage(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

function App() {
	const [folderName, setFolderName] = useState<string | null>(null);
	const [status, setStatus] = useState("");
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		loadRepoHandle()
			.then((handle) => setFolderName(handle?.name ?? null))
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
		</main>
	);
}

export default App;
