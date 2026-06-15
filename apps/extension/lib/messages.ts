import type { CaptureSource } from "@website-to-md/capture";

/** Popup → content script: capture the current page. */
export interface CapturePageMessage {
	type: "CAPTURE_PAGE";
}

/** Content script → popup: the capture result (or an error). */
export type CaptureResponse =
	| {
			ok: true;
			markdown: string;
			title: string;
			url: string;
			source: CaptureSource;
	  }
	| { ok: false; error: string };

export function isCapturePageMessage(
	value: unknown,
): value is CapturePageMessage {
	return (value as CapturePageMessage | undefined)?.type === "CAPTURE_PAGE";
}
