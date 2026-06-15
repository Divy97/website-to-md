import { stoplightAdapter } from "./adapters/stoplight";
import type { CaptureContext, SpecAdapter, SpecResult } from "./types";

/** Adapters tried, in order, before falling back to generic DOM extraction. */
export const defaultAdapters: SpecAdapter[] = [stoplightAdapter];

export async function runSpecAdapters(
	ctx: CaptureContext,
	adapters: SpecAdapter[],
): Promise<SpecResult | null> {
	for (const adapter of adapters) {
		if (!adapter.matches(ctx)) continue;
		try {
			const result = await adapter.run(ctx);
			if (result) return result;
		} catch {
			// adapter failed — try the next one, then fall back to DOM extraction
		}
	}
	return null;
}
