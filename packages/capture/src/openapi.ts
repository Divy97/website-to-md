/**
 * Formats a Stoplight "node" operation (an OpenAPI operation fragment) into
 * clean Markdown. Mirrors the structure Stoplight returns from
 * `/api/v1/projects/{id}/nodes/{slug}` so the agent gets the source spec, not
 * scraped prose.
 */

export interface OasSchema {
	type?: string;
	properties?: Record<string, OasSchema>;
	items?: OasSchema;
}

export interface OasParam {
	name?: string;
	required?: boolean;
	schema?: OasSchema;
}

export interface OasContent {
	mediaType?: string;
	examples?: Array<{ value?: unknown }>;
	schema?: OasSchema;
}

export interface OasResponse {
	code?: string;
	description?: string;
	contents?: OasContent[];
}

export interface OasRequest {
	path?: OasParam[];
	query?: OasParam[];
	headers?: OasParam[];
	cookie?: OasParam[];
	body?: { contents?: OasContent[] };
}

export interface OasSecurity {
	type?: string;
	in?: string;
	name?: string;
}

export interface OpenApiOperation {
	id?: string;
	method?: string;
	path?: string;
	summary?: string;
	description?: string;
	servers?: Array<{ url?: string; name?: string }>;
	request?: OasRequest;
	responses?: OasResponse[];
	security?: OasSecurity[][];
}

export function formatOpenApiOperation(op: OpenApiOperation): string {
	const out: string[] = [];
	const title = op.summary || op.id || "API Operation";
	out.push(`# ${title}`, "");

	const server = op.servers?.[0]?.url ?? "";
	const method = (op.method ?? "").toUpperCase();
	if (method || op.path) {
		out.push(`\`${method}\` \`${server}${op.path ?? ""}\``, "");
	}
	if (op.description) out.push(op.description, "");

	const security = formatSecurity(op.security);
	if (security) out.push("## Authentication", security, "");

	const req = op.request;
	if (req) {
		const groups: ReadonlyArray<readonly [string, OasParam[] | undefined]> = [
			["Path", req.path],
			["Query", req.query],
			["Header", req.headers],
			["Cookie", req.cookie],
		];
		for (const [label, list] of groups) {
			const table = formatParamTable(list);
			if (table) out.push(`## ${label} parameters`, table, "");
		}

		const body = req.body?.contents?.[0];
		if (body) {
			out.push(
				"## Request body",
				`Content type: \`${body.mediaType ?? "application/json"}\``,
				"",
			);
			const schemaLines = body.schema ? schemaToLines(body.schema) : [];
			if (schemaLines.length)
				out.push("Schema:", "```", ...schemaLines, "```", "");
			const example = body.examples?.[0]?.value;
			if (example !== undefined) {
				out.push(
					"Example:",
					"```json",
					JSON.stringify(example, null, 2),
					"```",
					"",
				);
			}
		}
	}

	if (op.responses?.length) {
		out.push("## Responses", "");
		for (const r of op.responses) {
			out.push(
				`### ${r.code ?? ""}${r.description ? ` — ${r.description}` : ""}`.trim(),
			);
			const example = r.contents?.[0]?.examples?.[0]?.value;
			if (example !== undefined) {
				out.push("```json", JSON.stringify(example, null, 2), "```");
			}
			out.push("");
		}
	}

	return out.join("\n").trim();
}

function formatSecurity(security?: OasSecurity[][]): string | null {
	if (!security?.length) return null;
	const options = security
		.map((alt) => alt.map(describeScheme).filter(Boolean).join(" + "))
		.filter(Boolean);
	return options.length ? options.map((o) => `- ${o}`).join("\n") : null;
}

function describeScheme(scheme: OasSecurity): string {
	if (scheme.type === "apiKey")
		return `API key (${scheme.in ?? "header"} \`${scheme.name ?? ""}\`)`;
	if (scheme.type === "oauth2") return "OAuth 2.0";
	return scheme.type ?? "";
}

function formatParamTable(params?: OasParam[]): string | null {
	if (!params?.length) return null;
	const rows = params.map(
		(p) =>
			`| \`${p.name ?? ""}\` | ${p.schema?.type ?? ""} | ${p.required ? "yes" : "no"} |`,
	);
	return [
		"| Name | Type | Required |",
		"|------|------|----------|",
		...rows,
	].join("\n");
}

function schemaToLines(schema: OasSchema, indent = 0): string[] {
	if (schema.type !== "object" || !schema.properties) return [];
	const pad = "  ".repeat(indent);
	const lines: string[] = [];
	for (const [key, child] of Object.entries(schema.properties)) {
		lines.push(`${pad}${key}: ${typeLabel(child)}`);
		if (child.type === "object" && child.properties) {
			lines.push(...schemaToLines(child, indent + 1));
		} else if (
			child.type === "array" &&
			child.items?.type === "object" &&
			child.items.properties
		) {
			lines.push(...schemaToLines(child.items, indent + 1));
		}
	}
	return lines;
}

function typeLabel(schema: OasSchema): string {
	if (schema.type === "array")
		return `array<${schema.items ? typeLabel(schema.items) : "any"}>`;
	return schema.type ?? "any";
}
