import { Readability } from "@mozilla/readability";

const CHROME_SELECTORS =
	"script,style,noscript,template,nav,header,footer,aside,[role='navigation'],[aria-hidden='true']";

/** Containers to consider when Readability fails (app-style docs, not prose). */
const CONTENT_SELECTORS = [
	"main",
	"[role='main']",
	"article",
	".sl-elements",
	"#content",
	".content",
	"#main",
];

/** Below this much extracted text, treat Readability as a failure and fall back. */
const MIN_READABILITY_CHARS = 400;

export interface ExtractResult {
	html: string;
	title: string;
	source: "readability" | "heuristic";
}

/**
 * Get the main-content HTML from a rendered document. Tries Readability first
 * (great for articles); for app-style pages where Readability finds nothing
 * useful, falls back to the largest meaningful content container.
 */
export function extractContentHtml(doc: Document): ExtractResult {
	try {
		const clone = doc.cloneNode(true) as Document;
		const article = new Readability(clone).parse();
		const textLen = article?.textContent?.trim().length ?? 0;
		if (article?.content && textLen >= MIN_READABILITY_CHARS) {
			return {
				html: article.content,
				title: article.title || doc.title,
				source: "readability",
			};
		}
	} catch {
		// fall through to heuristic
	}

	return { html: heuristicHtml(doc), title: doc.title, source: "heuristic" };
}

function heuristicHtml(doc: Document): string {
	let best: Element | null = null;
	let bestLen = 0;
	for (const selector of CONTENT_SELECTORS) {
		for (const el of Array.from(doc.querySelectorAll(selector))) {
			const len = (el.textContent ?? "").trim().length;
			if (len > bestLen) {
				best = el;
				bestLen = len;
			}
		}
	}

	const target = best ?? doc.body;
	if (!target) return "";

	const clone = target.cloneNode(true) as Element;
	for (const junk of Array.from(clone.querySelectorAll(CHROME_SELECTORS))) {
		junk.remove();
	}
	return clone.innerHTML;
}
