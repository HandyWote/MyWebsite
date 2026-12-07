import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * edge nginx 已移除，Next 是唯一对外入口。
 * 这些断言锁定原先由 nginx 承担的职责：反代 /api、/uploads、/health，以及安全响应头。
 */
type RewriteRule = { source: string; destination: string };

function flatten(
	rewrites:
		| RewriteRule[]
		| {
				beforeFiles?: RewriteRule[];
				afterFiles?: RewriteRule[];
				fallback?: RewriteRule[];
		  }
		| undefined,
): RewriteRule[] {
	if (!rewrites) return [];
	if (Array.isArray(rewrites)) return rewrites;
	return [
		...(rewrites.beforeFiles ?? []),
		...(rewrites.afterFiles ?? []),
		...(rewrites.fallback ?? []),
	];
}

async function loadRewrites(backendUrl = "http://backend:5000") {
	vi.resetModules();
	process.env.BACKEND_INTERNAL_URL = backendUrl;
	const module = await import("../../next.config");
	const rules = await module.default.rewrites?.();
	return new Map(
		flatten(rules as RewriteRule[] | undefined).map((rule) => [
			rule.source,
			rule.destination,
		]),
	);
}

async function loadHeaders() {
	vi.resetModules();
	const module = await import("../../next.config");
	const rules = (await module.default.headers?.()) ?? [];
	return new Map(
		rules.map((rule) => [
			rule.source,
			new Map(rule.headers.map((header) => [header.key, header.value])),
		]),
	);
}

describe("next.config 对外入口契约", () => {
	beforeEach(() => {
		process.env.BACKEND_INTERNAL_URL = "http://backend:5000";
	});

	it("把 /api、/uploads、/health 都反代到 backend", async () => {
		const routes = await loadRewrites();

		expect(routes.get("/api/:path*")).toBe("http://backend:5000/api/:path*");
		expect(routes.get("/uploads/:path*")).toBe(
			"http://backend:5000/uploads/:path*",
		);
		expect(routes.get("/health")).toBe("http://backend:5000/health");
	});

	it("backend 地址来自 BACKEND_INTERNAL_URL 且去掉尾部斜杠", async () => {
		const routes = await loadRewrites("http://backend:5000/");

		expect(routes.get("/api/:path*")).toBe("http://backend:5000/api/:path*");
	});

	it("补上原先由 nginx 加的安全响应头", async () => {
		const headers = await loadHeaders();
		const global = headers.get("/:path*");

		expect(global).toBeDefined();
		expect(global?.get("X-Content-Type-Options")).toBe("nosniff");
		expect(global?.get("X-Frame-Options")).toBe("SAMEORIGIN");
		expect(global?.get("Referrer-Policy")).toBe(
			"strict-origin-when-cross-origin",
		);
	});

	it("反代请求体上限不低于 backend 的 50MB 上传限制", async () => {
		vi.resetModules();
		const module = await import("../../next.config");
		const limit = module.default.experimental?.proxyClientMaxBodySize;

		// Next 默认 10MB，会把 PDF 上传截断成 500。
		expect(limit).toBe("60mb");
	});

	it("3D 静态资源走长缓存", async () => {
		const headers = await loadHeaders();

		expect(headers.get("/3d/:path*")?.get("Cache-Control")).toBe(
			"public, max-age=31536000, immutable",
		);
	});
});
