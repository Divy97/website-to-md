import { formatOpenApiOperation, type OpenApiOperation } from "../openapi";
import type { CaptureContext, SpecAdapter, SpecResult } from "../types";

/** The node slug is the last path segment, e.g. `/docs/<project>/<slug>`. */
function currentNodeSlug(pathname: string): string | null {
	return pathname.match(/\/docs\/[^/]+\/([^/]+)\/?$/)?.[1] ?? null;
}

/**
 * The page already fetched its own node API on load, so the URL (which carries
 * the otherwise-undiscoverable project id) is sitting in resource timings.
 * Read it back rather than trying to reconstruct it.
 */
function findNodeApiUrl(slug: string): string | null {
	for (const entry of performance.getEntriesByType("resource")) {
		const url = entry.name;
		if (url.includes("/api/v1/projects/") && url.includes(`/nodes/${slug}`)) {
			return url;
		}
	}
	return null;
}

export const stoplightAdapter: SpecAdapter = {
	name: "stoplight",

	matches(ctx: CaptureContext): boolean {
		const { host } = ctx.location;
		return host === "stoplight.io" || host.endsWith(".stoplight.io");
	},

	async run(ctx: CaptureContext): Promise<SpecResult | null> {
		const slug = currentNodeSlug(ctx.location.pathname);
		if (!slug) return null;

		const apiUrl = findNodeApiUrl(slug);
		if (!apiUrl) return null;

		const res = await ctx.fetch(apiUrl, { credentials: "include" });
		if (!res.ok) return null;

		const json = (await res.json()) as {
			data?: OpenApiOperation;
			title?: string;
		};
		const op = json.data;
		if (!op || (!op.method && !op.responses)) return null;

		return {
			body: formatOpenApiOperation(op),
			title: op.summary || json.title || ctx.document.title,
		};
	},
};
