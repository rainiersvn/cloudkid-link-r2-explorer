import { createExecutionContext, env } from "cloudflare:test";
import { SignJWT, exportJWK, generateKeyPair } from "jose";
import { afterEach, expect, it, vi } from "vitest";
import { createTestApp } from "./setup";

const origin = "https://explorer.example";
const bindings = {
	...env,
	GOOGLE_CLIENT_ID: "test-client",
	GOOGLE_CLIENT_SECRET: "test-secret",
	GOOGLE_ALLOWED_EMAILS: "member@example.com",
	SESSION_SECRET: "a-test-only-secret-of-at-least-32-bytes",
};
const app = createTestApp({
	googleOAuth: true,
	bucketCatalogue: [
		{
			name: "example-connected",
			jurisdiction: "default",
			alias: "MY_TEST_BUCKET_1",
		},
		{ name: "example-private", jurisdiction: "eu", alias: "NOT_BOUND" },
	],
});
function request(path: string, init?: RequestInit, overrides = {}) {
	return app.fetch(
		new Request(origin + path, init),
		{ ...bindings, ...overrides },
		createExecutionContext(),
	);
}
afterEach(() => vi.unstubAllGlobals());

it("protects dashboard, API and old Access clients even with incomplete configuration", async () => {
	const login = await request("/");
	expect(login.status).toBe(200);
	expect(login.headers.get("content-type")).toContain("text/html");
	const markup = await login.text();
	expect(markup).toContain("<title>R2 Explorer</title>");
	expect(markup).toContain('href="/favicon.svg"');
	expect(markup).toContain("A quieter way to explore");
	expect(markup).toContain('href="/auth/google/start"');
	expect(markup).toContain("@media (max-width: 820px)");
	const favicon = await request("/favicon.svg");
	expect(favicon.status).toBe(200);
	expect(favicon.headers.get("content-type")).toContain("image/svg+xml");
	expect(await favicon.text()).toContain("<svg");
	expect((await request("/favicon.ico")).status).toBe(204);
	expect(
		(
			await request("/api/server/config", {
				headers: { "Cf-Access-Jwt-Assertion": "old" },
			})
		).status,
	).toBe(401);
	expect(
		(await request("/api/buckets/test", {}, { GOOGLE_ALLOWED_EMAILS: "" }))
			.status,
	).toBe(503);
	expect(
		(await request("/auth/google/callback?code=code&state=wrong")).status,
	).toBe(400);
	expect((await request("/api/health")).status).toBe(200);
});

it("exchanges a PKCE code, checks the roster and issues a scoped session", async () => {
	const start = await request("/auth/google/start");
	const authorize = new URL(start.headers.get("location") || "");
	const params = authorize.searchParams;
	expect(params.get("redirect_uri")).toBe(`${origin}/auth/google/callback`);
	expect(params.get("code_challenge_method")).toBe("S256");
	const flow = (start.headers.get("set-cookie") || "").split(";")[0] || "";
	const { publicKey, privateKey } = await generateKeyPair("RS256");
	const jwk = { ...(await exportJWK(publicKey)), kid: "test", alg: "RS256" };
	const idToken = await new SignJWT({
		email: "member@example.com",
		email_verified: true,
		nonce: params.get("nonce"),
	})
		.setSubject("account")
		.setAudience(bindings.GOOGLE_CLIENT_ID)
		.setIssuer("https://accounts.google.com")
		.setExpirationTime("5m")
		.setProtectedHeader({ alg: "RS256", kid: "test" })
		.sign(privateKey);
	vi.stubGlobal("fetch", async (url, init) => {
		if (String(url).includes("/certs")) return Response.json({ keys: [jwk] });
		expect(String(url)).toBe("https://oauth2.googleapis.com/token");
		expect(init.body.get("code_verifier")).toHaveLength(43);
		return Response.json({ id_token: idToken });
	});
	const callback = `/auth/google/callback?code=test&state=${params.get("state")}`;
	expect(
		(
			await request(
				callback,
				{ headers: { cookie: flow } },
				{ GOOGLE_ALLOWED_EMAILS: "other@example.com" },
			)
		).status,
	).toBe(403);
	const signedIn = await request(callback, { headers: { cookie: flow } });
	expect(signedIn.status).toBe(302);
	const cookie =
		signedIn.headers
			.getSetCookie()
			.find((value) => value.startsWith("__Host-r2_session=")) || "";
	expect(cookie).toContain("HttpOnly");
	const headers = { cookie: cookie.split(";")[0] || "" };
	const signedInConfig = await request("/api/server/config", { headers });
	expect(signedInConfig.status).toBe(200);
	expect(signedInConfig.headers.get("cache-control")).toBe("private, no-store");
	expect(await signedInConfig.json()).toMatchObject({
		bucketCatalogue: [
			{
				name: "example-connected",
				jurisdiction: "default",
				alias: "MY_TEST_BUCKET_1",
			},
			{ name: "example-private", jurisdiction: "eu", alias: null },
		],
	});
	const anonymousConfig = await request("/api/server/config");
	expect(anonymousConfig.status).toBe(401);
	expect(await anonymousConfig.text()).not.toContain("example-private");
	expect(
		(
			await request(
				"/api/server/config",
				{ headers },
				{ GOOGLE_ALLOWED_EMAILS: "other@example.com" },
			)
		).status,
	).toBe(401);
	expect(
		(await request("/auth/logout", { method: "POST", headers })).status,
	).toBe(403);
	const logout = await request("/auth/logout", {
		method: "POST",
		headers: { ...headers, origin },
	});
	expect(logout.headers.get("set-cookie")).toContain("Max-Age=0");
});

it("limits owner bindings to authenticated list, head, and download", async () => {
	const alias = "OWNER_R2_FIXTURE";
	const key = btoa("fixture.txt");
	const privateBucket = env.OWNER_R2_FIXTURE;
	await privateBucket.put("fixture.txt", "private bytes");
	await privateBucket.put(
		".r2-explorer/sharable-links/owner-fixture.json",
		"{}",
	);
	const ownerEmail = "owner@example.com";
	const overrides = {
		[alias]: privateBucket,
		GOOGLE_ALLOWED_EMAILS: `${ownerEmail},member@example.com`,
		EXPLORER_OWNER_EMAIL: ownerEmail,
	};
	async function session(email: string) {
		const token = await new SignJWT({ email, sub: email })
			.setProtectedHeader({ alg: "HS256" })
			.setIssuer(origin)
			.setAudience("__Host-r2_session")
			.setExpirationTime("5m")
			.sign(new TextEncoder().encode(bindings.SESSION_SECRET));
		return { cookie: `__Host-r2_session=${token}` };
	}
	const owner = await session(ownerEmail);
	const member = await session("member@example.com");
	const path = `/api/buckets/${alias}`;
	const send = (
		url: string,
		headers: HeadersInit,
		method = "GET",
		body?: object,
	) =>
		request(
			url,
			{
				headers: {
					...headers,
					...(body && { "content-type": "application/json" }),
				},
				method,
				body: body ? JSON.stringify(body) : undefined,
			},
			overrides,
		);

	expect((await send(path, {})).status).toBe(401);
	expect((await send(path, member)).status).toBe(404);
	expect((await send(`${path}/${key}`, member)).status).toBe(404);
	expect(
		(
			await request(
				path,
				{ headers: owner },
				{ ...overrides, EXPLORER_OWNER_EMAIL: "" },
			)
		).status,
	).toBe(404);
	const memberConfig = await send("/api/server/config", member);
	expect(await memberConfig.text()).not.toContain(alias);
	const ownerConfig = await send("/api/server/config", owner);
	expect(await ownerConfig.json()).toMatchObject({
		buckets: expect.arrayContaining([
			{ name: alias, readonly: true, publicUrl: null },
		]),
	});
	expect(await (await send(path, owner)).text()).toContain("fixture.txt");
	expect((await send(`${path}/${key}/head`, owner)).status).toBe(200);
	const file = await send(`${path}/${key}`, owner);
	expect(file.headers.get("cache-control")).toBe("private, no-store");
	expect(await file.text()).toBe("private bytes");

	for (const action of [
		"upload",
		"folder",
		"delete",
		"move",
		"copy",
		"multipart/create",
		`${key}/share`,
		key,
	]) {
		expect(
			(await send(`${path}/${action}`, owner, "POST", { key: "fixture.txt" }))
				.ok,
		).toBe(false);
	}
	expect((await send(`${path}/shares`, owner)).ok).toBe(false);
	expect((await send("/share/owner-fixture", {})).status).toBe(404);
	expect(await (await privateBucket.get("fixture.txt"))?.text()).toBe(
		"private bytes",
	);
	expect((await send("/api/buckets/MY_TEST_BUCKET_1", member)).status).toBe(
		200,
	);
});
