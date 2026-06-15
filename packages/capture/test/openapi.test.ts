import { describe, expect, it } from "vitest";
import { formatOpenApiOperation, type OpenApiOperation } from "../src/openapi";

// Trimmed from the real Stoplight payload captured from jurnal-mekari.stoplight.io.
const operation: OpenApiOperation = {
	id: "ae6b9174f114b",
	method: "post",
	path: "/{authorization_path}/api/v1/customer_credit_memo_refund",
	summary: "Create Customer Credit Memo Refund",
	description: "Create customer credit memo refund in the current company",
	servers: [{ url: "https://api.jurnal.id", name: "Jurnal-API" }],
	request: {
		path: [
			{
				name: "authorization_path",
				required: true,
				schema: { type: "string" },
			},
		],
		body: {
			contents: [
				{
					mediaType: "application/json",
					examples: [
						{ value: { customer_credit_memo_refund: { person_id: 51 } } },
					],
					schema: {
						type: "object",
						properties: {
							customer_credit_memo_refund: {
								type: "object",
								properties: {
									person_id: { type: "integer" },
									credit_memo_refund_lines_attributes: {
										type: "array",
										items: {
											type: "object",
											properties: { credit_memo_id: { type: "integer" } },
										},
									},
								},
							},
						},
					},
				},
			],
		},
	},
	responses: [
		{
			code: "200",
			contents: [
				{
					mediaType: "application/json",
					examples: [{ value: { customer_credit_memo_refund: { id: 930 } } }],
				},
			],
		},
	],
	security: [
		[{ type: "apiKey", in: "header", name: "apikey" }],
		[{ type: "oauth2" }],
	],
};

describe("formatOpenApiOperation", () => {
	const md = formatOpenApiOperation(operation);

	it("renders the title and method/path line", () => {
		expect(md).toContain("# Create Customer Credit Memo Refund");
		expect(md).toContain(
			"`POST` `https://api.jurnal.id/{authorization_path}/api/v1/customer_credit_memo_refund`",
		);
	});

	it("renders both auth options", () => {
		expect(md).toContain("API key (header `apikey`)");
		expect(md).toContain("OAuth 2.0");
	});

	it("renders the path parameter table", () => {
		expect(md).toContain("| `authorization_path` | string | yes |");
	});

	it("renders the request body schema (nested + arrays) and example", () => {
		expect(md).toContain("person_id: integer");
		expect(md).toContain("credit_memo_refund_lines_attributes: array<object>");
		expect(md).toContain("credit_memo_id: integer");
		expect(md).toContain('"person_id": 51');
	});

	it("renders the response example", () => {
		expect(md).toContain("### 200");
		expect(md).toContain('"id": 930');
	});
});
