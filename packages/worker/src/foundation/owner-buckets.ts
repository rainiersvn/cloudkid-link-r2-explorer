import { HTTPException } from "hono/http-exception";
import type { AppContext, AppEnv } from "../types";

// This namespace is reserved for deployment-managed, owner-only bindings.
export const isOwnerBucket = (alias: string) => alias.startsWith("OWNER_R2_");

export function isolateOwnerBuckets(env: AppEnv) {
	const ordinary = Object.assign(Object.create(null), env) as AppEnv;
	const ownerBuckets = Object.create(null) as Record<string, R2Bucket>;
	for (const [alias, value] of Object.entries(env)) {
		if (isOwnerBucket(alias)) {
			delete ordinary[alias];
			if (typeof (value as R2Bucket)?.list === "function") {
				ownerBuckets[alias] = value as R2Bucket;
			}
		}
	}
	return { ordinary, ownerBuckets };
}

export function visibleOwnerBuckets(c: AppContext): Record<string, R2Bucket> {
	const email = (
		c.env as unknown as { EXPLORER_OWNER_EMAIL?: string }
	).EXPLORER_OWNER_EMAIL?.trim().toLowerCase();
	if (
		email &&
		c.get("authentication_type") === "google" &&
		c.get("authentication_username") === email
	) {
		return c.get("ownerBuckets") ?? {};
	}
	return {};
}

export function readBucket(c: AppContext, alias: string): R2Bucket | undefined {
	if (!isOwnerBucket(alias)) return c.env[alias];
	const bucket = visibleOwnerBuckets(c)[alias];
	if (!bucket) throw new HTTPException(404, { message: "Bucket not found" });
	c.header("Cache-Control", "private, no-store");
	return bucket;
}
