import { defineConfig } from "wxt";

// See https://wxt.dev/api/config.html
export default defineConfig({
	modules: ["@wxt-dev/module-react"],
	manifest: {
		name: "website-to-md",
		description:
			"Capture the current page as agent-ready Markdown into your repo.",
		permissions: ["activeTab", "storage", "alarms"],
		host_permissions: ["<all_urls>"],
		commands: {
			_execute_action: {
				suggested_key: {
					default: "Ctrl+Shift+S",
					mac: "Command+Shift+S",
				},
				description: "Capture this page to Markdown",
			},
		},
	},
});
