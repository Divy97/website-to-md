/** Captures land in `<repo>/.agent/refs/`. */
const REFS_PATH = [".agent", "refs"] as const;

/** Ensure read/write permission for a stored handle, re-prompting if needed. */
export async function ensurePermission(
	handle: FileSystemHandle,
	mode: "read" | "readwrite" = "readwrite",
): Promise<boolean> {
	const descriptor = { mode };
	if ((await handle.queryPermission?.(descriptor)) === "granted") return true;
	return (await handle.requestPermission?.(descriptor)) === "granted";
}

/** Write `contents` to `<root>/.agent/refs/<filename>`, creating dirs as needed. */
export async function writeMarkdown(
	root: FileSystemDirectoryHandle,
	filename: string,
	contents: string,
): Promise<string> {
	let dir = root;
	for (const part of REFS_PATH) {
		dir = await dir.getDirectoryHandle(part, { create: true });
	}
	const fileHandle = await dir.getFileHandle(filename, { create: true });
	const writable = await fileHandle.createWritable();
	await writable.write(contents);
	await writable.close();
	return `${REFS_PATH.join("/")}/${filename}`;
}
