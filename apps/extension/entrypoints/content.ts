import { capture } from "@website-to-md/capture";
import { type CaptureResponse, isCapturePageMessage } from "@/lib/messages";

export default defineContentScript({
	matches: ["<all_urls>"],
	main() {
		browser.runtime.onMessage.addListener((message: unknown) => {
			if (!isCapturePageMessage(message)) return;
			// Returning a promise sends its resolved value back as the response.
			return runCapture();
		});
	},
});

async function runCapture(): Promise<CaptureResponse> {
	try {
		const result = await capture({
			document,
			location: {
				href: location.href,
				host: location.host,
				pathname: location.pathname,
				origin: location.origin,
			},
			fetch: window.fetch.bind(window),
			now: () => new Date(),
		});
		return { ok: true, ...result };
	} catch (error) {
		return {
			ok: false,
			error: error instanceof Error ? error.message : String(error),
		};
	}
}
