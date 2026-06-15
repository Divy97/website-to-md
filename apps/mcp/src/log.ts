/**
 * Log to **stderr only**. In an MCP stdio server, stdout is reserved for the
 * JSON-RPC stream — writing anything else there corrupts the protocol.
 */
export function log(message: string): void {
	process.stderr.write(`[website-to-md] ${message}\n`);
}
