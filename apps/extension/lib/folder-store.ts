// Persists the chosen repo-root directory handle across popup sessions.
// FileSystemDirectoryHandle is structured-cloneable, so it round-trips through
// IndexedDB (chrome.storage cannot store handles).

const DB_NAME = "website-to-md";
const STORE = "handles";
const KEY = "repoRoot";

function openDb(): Promise<IDBDatabase> {
	return new Promise((resolve, reject) => {
		const request = indexedDB.open(DB_NAME, 1);
		request.onupgradeneeded = () => {
			request.result.createObjectStore(STORE);
		};
		request.onsuccess = () => resolve(request.result);
		request.onerror = () => reject(request.error);
	});
}

export async function saveRepoHandle(
	handle: FileSystemDirectoryHandle,
): Promise<void> {
	const db = await openDb();
	try {
		await new Promise<void>((resolve, reject) => {
			const tx = db.transaction(STORE, "readwrite");
			tx.objectStore(STORE).put(handle, KEY);
			tx.oncomplete = () => resolve();
			tx.onerror = () => reject(tx.error);
		});
	} finally {
		db.close();
	}
}

export async function loadRepoHandle(): Promise<FileSystemDirectoryHandle | null> {
	const db = await openDb();
	try {
		return await new Promise<FileSystemDirectoryHandle | null>(
			(resolve, reject) => {
				const tx = db.transaction(STORE, "readonly");
				const request = tx.objectStore(STORE).get(KEY);
				request.onsuccess = () =>
					resolve((request.result as FileSystemDirectoryHandle) ?? null);
				request.onerror = () => reject(request.error);
			},
		);
	} finally {
		db.close();
	}
}
