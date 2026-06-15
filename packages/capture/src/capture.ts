import { extractContentHtml } from "./extract";
import { buildFrontmatter } from "./frontmatter";
import { htmlToMarkdown } from "./markdown";
import { defaultAdapters, runSpecAdapters } from "./spec-grab";
import type {
	CaptureContext,
	CaptureResult,
	CaptureSource,
	SpecAdapter,
} from "./types";

/**
 * Capture the current page as agent-ready Markdown.
 *
 * 1. Try source-spec adapters (e.g. Stoplight → OpenAPI).
 * 2. Otherwise extract main content (Readability, then a heuristic fallback).
 * 3. Prepend YAML provenance frontmatter.
 */
export async function capture(
	ctx: CaptureContext,
	adapters: SpecAdapter[] = defaultAdapters,
): Promise<CaptureResult> {
	const url = ctx.location.href;
	let body: string;
	let title: string;
	let source: CaptureSource;

	const spec = await runSpecAdapters(ctx, adapters);
	if (spec) {
		body = spec.body;
		title = spec.title;
		source = "openapi";
	} else {
		const extracted = extractContentHtml(ctx.document);
		body = htmlToMarkdown(extracted.html);
		title = extracted.title;
		source = extracted.source;
	}

	const frontmatter = buildFrontmatter({
		source_url: url,
		title,
		captured_at: ctx.now().toISOString(),
	});

	return { markdown: `${frontmatter}\n\n${body}\n`, title, url, source };
}
