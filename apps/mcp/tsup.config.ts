import { defineConfig } from "tsup";

export default defineConfig({
	entry: ["src/index.ts"],
	format: ["esm"],
	target: "node20",
	clean: true,
	// The shebang in src/index.ts is preserved so `dist/index.js` runs as a CLI.
	// Runtime deps (sdk, ws, zod) stay external — resolved from node_modules.
});
