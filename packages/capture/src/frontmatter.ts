export interface FrontmatterFields {
	source_url: string;
	title: string;
	/** ISO 8601 timestamp. */
	captured_at: string;
}

/**
 * Turn a page title into a stable, filesystem-safe slug for the `.md` name.
 * `NFKD` decomposes accented characters into base + combining mark; `\p{M}`
 * strips the combining marks so `é` collapses to `e` rather than becoming a
 * separator.
 */
export function slugify(input: string): string {
	const slug = input
		.normalize("NFKD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 80)
		.replace(/-+$/g, "");
	return slug || "untitled";
}

function quote(value: string): string {
	return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

/** Build the YAML provenance block prepended to every capture. */
export function buildFrontmatter(fields: FrontmatterFields): string {
	return [
		"---",
		`source_url: ${quote(fields.source_url)}`,
		`title: ${quote(fields.title)}`,
		`captured_at: ${fields.captured_at}`,
		"---",
	].join("\n");
}
