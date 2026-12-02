import type { Context } from "hono";

export type BasicAuthType = {
	username: string;
	password: string;
};

export type BucketConfig = {
	publicUrl?: string;
};

export type R2ExplorerConfig = {
	readonly?: boolean;
	cors?: boolean;
	googleOAuth?: boolean;
	dashboardUrl?: string;
	emailRouting?:
		| {
				targetBucket: string;
		  }
		| false;
	showHiddenFiles?: boolean;
	basicAuth?: BasicAuthType | BasicAuthType[];
	buckets?: Record<string, BucketConfig>;
	bucketCatalogue?: {
		name: string;
		jurisdiction: string;
		alias: string | null;
	}[];
};

export type ShareMetadata = {
	bucket: string;
	key: string;
	expiresAt?: number;
	passwordHash?: string;
	maxDownloads?: number;
	currentDownloads: number;
	createdBy: string;
	createdAt: number;
	/** Consecutive wrong password guesses since the last success. */
	failedAttempts?: number;
	/** Epoch ms until which further password guesses are refused. */
	lockedUntil?: number;
};

export type AppEnv = {
	ASSETS: Fetcher;
	[key: string]: R2Bucket;
};
export type AppVariables = {
	config: R2ExplorerConfig;
	ownerBuckets?: Record<string, R2Bucket>;
	authentication_type?: string;
	authentication_username?: string;
};
export type AppContext = Context<{ Bindings: AppEnv; Variables: AppVariables }>;
