const jurisdictions = ["default", "eu", "us", "fedramp", "fedramp-high"];

async function loadBucketCatalogue(account, token, bindings, request = fetch) {
	if (!/^[a-f0-9]{32}$/i.test(account) || !token) {
		throw new Error("R2 inventory requires the deployment account and token");
	}
	const catalogue = [];
	for (const jurisdiction of jurisdictions) {
		const url = new URL(`https://api.cloudflare.com/client/v4/accounts/${account}/r2/buckets`);
		url.searchParams.set("per_page", "1000");
		const cursors = new Set();
		do {
			const response = await request(url, {
				headers: { Authorization: `Bearer ${token}`, "cf-r2-jurisdiction": jurisdiction },
				signal: AbortSignal.timeout(15000),
			});
			const raw = await response.text();
			let page;
			try {
				page = JSON.parse(raw);
			} catch {
				// The FedRAMP High endpoint rejects commercial accounts with a
				// plain BadRequest instead of a structured Cloudflare API error.
				if (jurisdiction === "fedramp-high" && cursors.size === 0 &&
					response.status === 400 && raw.trim() === "BadRequest") {
					console.warn("R2 inventory: FedRAMP High is not accessible to this account token");
					break;
				}
				throw new Error(`Invalid R2 inventory response for ${jurisdiction} (HTTP ${response.status})`);
			}
			if (!response.ok || !page.success || !Array.isArray(page.result?.buckets)) {
				// FedRAMP is a separately provisioned environment. An explicit
				// access denial is expected for normal commercial accounts.
				if (jurisdiction.startsWith("fedramp") && cursors.size === 0 &&
					page.errors?.some(({ code }) => code === 10003)) {
					console.warn(`R2 inventory: ${jurisdiction} is not accessible to this account token`);
					break;
				}
				throw new Error(`Could not catalogue R2 jurisdiction ${jurisdiction} (HTTP ${response.status})`);
			}
			for (const bucket of page.result.buckets) {
				const name = bucket.name;
				if (typeof name !== "string" || !/^[a-z0-9][a-z0-9-]{1,62}[a-z0-9]$/.test(name)) {
					throw new Error("Cloudflare returned an invalid R2 bucket name");
				}
				const alias = bindings.find((entry) =>
					entry.bucketName === name && (entry.jurisdiction || "default") === jurisdiction
				)?.alias ?? null;
				catalogue.push({ name, jurisdiction, alias });
			}
			const cursor = page.result_info?.cursor;
			if (!cursor) break;
			if (cursors.has(cursor)) throw new Error("R2 inventory cursor repeated");
			cursors.add(cursor);
			url.searchParams.set("cursor", cursor);
		} while (true);
	}
	return catalogue.sort((a, b) => a.name.localeCompare(b.name) || a.jurisdiction.localeCompare(b.jurisdiction));
}

module.exports = { loadBucketCatalogue };
