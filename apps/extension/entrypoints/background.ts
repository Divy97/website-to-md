export default defineBackground(() => {
	// Manual capture is driven entirely by the popup, which opens via the toolbar
	// action or the `_execute_action` keyboard command (Ctrl/Cmd+Shift+S).
	//
	// The agent-pull MCP WebSocket bridge (milestone 3) will live here.
});
