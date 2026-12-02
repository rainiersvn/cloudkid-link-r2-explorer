const assert = require("node:assert/strict");
const { test } = require("node:test");
const { loadBucketCatalogue } = require("./bucketCatalogue.cjs");

test("collects each page and links only matching existing bindings", async () => {
	const calls = [];
	const result = await loadBucketCatalogue("a".repeat(32), "test-only", [
		{ alias: "EXISTING", bucketName: "already-bound" },
		{ alias: "WRONG_REGION", bucketName: "eu-only" },
	], async (url, { headers }) => {
		const region = headers["cf-r2-jurisdiction"];
		const cursor = url.searchParams.get("cursor");
		calls.push([region, cursor]);
		const buckets = region === "default"
			? [{ name: cursor ? "already-bound" : "still-private" }]
			: region === "eu" ? [{ name: "eu-only" }] : [];
		return Response.json({
			success: true,
			result: { buckets },
			result_info: { cursor: region === "default" && !cursor ? "next" : undefined },
		});
	});
	assert.equal(calls.length, 6);
	assert.deepEqual(result, [
		{ name: "already-bound", jurisdiction: "default", alias: "EXISTING" },
		{ name: "eu-only", jurisdiction: "eu", alias: null },
		{ name: "still-private", jurisdiction: "default", alias: null },
	]);
});

test("commercial jurisdiction errors stop the deployment instead of publishing an incomplete inventory", async () => {
	await assert.rejects(loadBucketCatalogue("a".repeat(32), "test-only", [], async () =>
		Response.json({ success: false, errors: [{ code: 10003 }] }, { status: 403 }),
	), /Could not catalogue R2 jurisdiction default/);
});
test("unsupported FedRAMP endpoints do not discard the commercial catalogue", async () => {
	const result = await loadBucketCatalogue("a".repeat(32), "test-only", [], async (_url, { headers }) => {
		switch (headers["cf-r2-jurisdiction"]) {
			case "fedramp":
				return Response.json({ success: false, errors: [{ code: 10003 }] }, { status: 403 });
			case "fedramp-high":
				return new Response("BadRequest", { status: 400 });
			default:
				return Response.json({ success: true, result: { buckets: headers["cf-r2-jurisdiction"] === "default" ? [{ name: "normal-bucket" }] : [] } });
		}
	});
	assert.deepEqual(result, [{ name: "normal-bucket", jurisdiction: "default", alias: null }]);
});
