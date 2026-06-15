/// <reference path="./turndown-plugin-gfm.d.ts" />
import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";

/** A Turndown instance tuned for LLM-friendly output (ATX headings, fenced code, GFM tables). */
export function createTurndown(): TurndownService {
	const td = new TurndownService({
		headingStyle: "atx",
		codeBlockStyle: "fenced",
		bulletListMarker: "-",
		emDelimiter: "_",
	});
	td.use(gfm);

	// Preserve the code language from `language-xxx` / `lang-xxx` class names so
	// fenced blocks keep their syntax hint.
	td.addRule("fencedCodeWithLang", {
		filter: (node) =>
			node.nodeName === "PRE" &&
			node.firstChild != null &&
			node.firstChild.nodeName === "CODE",
		replacement: (content, node) => {
			const code = (node as HTMLElement).firstChild as HTMLElement | null;
			if (!code) return content;
			const className = code.getAttribute("class") ?? "";
			const lang = className.match(/(?:language|lang)-(\S+)/)?.[1] ?? "";
			const text = (code.textContent ?? "").replace(/\n$/, "");
			return `\n\n\`\`\`${lang}\n${text}\n\`\`\`\n\n`;
		},
	});

	return td;
}

export function htmlToMarkdown(html: string): string {
	return createTurndown().turndown(html).trim();
}
