/** Which extraction path produced the markdown. */
export type CaptureSource = "openapi" | "readability" | "heuristic";

/** Minimal structural subset of `window.location` the engine needs. */
export interface LocationLike {
	href: string;
	host: string;
	pathname: string;
	origin: string;
}

/**
 * Everything the capture engine touches, injected so the pure logic stays
 * testable without a real browser.
 */
export interface CaptureContext {
	document: Document;
	location: LocationLike;
	fetch: typeof fetch;
	now: () => Date;
}

/** Result of a spec adapter: a markdown body WITHOUT frontmatter. */
export interface SpecResult {
	body: string;
	title: string;
}

/**
 * A best-effort source-spec extractor for a specific docs platform
 * (e.g. Stoplight). Adapters run before generic DOM extraction; returning
 * `null` (or throwing) falls back to Readability.
 */
export interface SpecAdapter {
	readonly name: string;
	matches(ctx: CaptureContext): boolean;
	run(ctx: CaptureContext): Promise<SpecResult | null>;
}

export interface CaptureResult {
	/** Full document, including YAML frontmatter. */
	markdown: string;
	title: string;
	url: string;
	source: CaptureSource;
}
