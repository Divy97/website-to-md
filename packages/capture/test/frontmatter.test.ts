import { describe, expect, it } from "vitest";
import { buildFrontmatter, slugify } from "../src/frontmatter";

describe("slugify", () => {
	it("kebab-cases a title", () => {
		expect(slugify("Create Customer Credit Memo Refund")).toBe(
			"create-customer-credit-memo-refund",
		);
	});

	it("strips punctuation and collapses separators", () => {
		expect(slugify("Foo: Bar / Baz!!")).toBe("foo-bar-baz");
	});

	it("decomposes accented characters", () => {
		expect(slugify("Crème Brûlée")).toBe("creme-brulee");
	});

	it("falls back to 'untitled' when nothing survives", () => {
		expect(slugify("   ")).toBe("untitled");
		expect(slugify("///")).toBe("untitled");
	});
});

describe("buildFrontmatter", () => {
	it("emits a YAML block with quoted, escaped strings", () => {
		const fm = buildFrontmatter({
			source_url: "https://x.test/a",
			title: 'A "quoted" title',
			captured_at: "2026-06-15T00:00:00.000Z",
		});
		expect(fm.startsWith("---\n")).toBe(true);
		expect(fm.endsWith("\n---")).toBe(true);
		expect(fm).toContain('source_url: "https://x.test/a"');
		expect(fm).toContain('title: "A \\"quoted\\" title"');
		expect(fm).toContain("captured_at: 2026-06-15T00:00:00.000Z");
	});
});
