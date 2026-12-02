import { OpenAPIRoute } from "chanfana";
import { visibleOwnerBuckets } from "../../foundation/owner-buckets";
import { settings } from "../../foundation/settings";
import type { AppContext } from "../../types";

export class GetInfo extends OpenAPIRoute {
	schema = {
		operationId: "get-server-info",
		tags: ["Server"],
		summary: "Get server info",
	};

	async handle(c: AppContext) {
		const {
			basicAuth,
			buckets: bucketsConfig,
			bucketCatalogue,
			...config
		} = c.get("config");

		const buckets = [];

		for (const [key, value] of Object.entries(c.env)) {
			if (value.constructor.name === "R2Bucket") {
				buckets.push({
					name: key,
					publicUrl: bucketsConfig?.[key]?.publicUrl || null,
				});
			}
		}

		for (const name of Object.keys(visibleOwnerBuckets(c))) {
			buckets.push({ name, publicUrl: null, readonly: true });
		}
		c.header("Cache-Control", "private, no-store");

		const bound = new Set(buckets.map(({ name }) => name));
		const catalogue =
			c.get("authentication_type") === "google"
				? bucketCatalogue?.map(({ name, jurisdiction, alias }) => ({
						name,
						jurisdiction,
						alias: alias && bound.has(alias) ? alias : null,
					}))
				: undefined;

		return {
			version: settings.version,
			config: config,
			auth: c.get("authentication_type")
				? {
						type: c.get("authentication_type"),
						username: c.get("authentication_username"),
					}
				: undefined,
			buckets: buckets,
			...(catalogue && { bucketCatalogue: catalogue }),
		};
	}
}
