import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	clearProjectsStaleFallback,
	getArticle,
	getArticlePage,
	getProjects,
	getPublicProfile,
	getSitemapArticlePage,
	formatListDate,
} from "./publicApi.server";

const { serverRequestMock } = vi.hoisted(() => ({
	serverRequestMock: vi.fn(),
}));

vi.mock("./server", () => ({ serverRequest: serverRequestMock }));

const repo = (id: number) => ({
	id,
	name: `repo-${id}`,
	description: id === 105 ? null : `description-${id}`,
	topics: id === 105 ? ["next", "react", "go", "ignored"] : [],
	language: "TypeScript",
	stargazers_count: id,
	forks_count: id + 1,
	updated_at: "2026-07-30T00:00:00Z",
	html_url: `https://github.com/octocat/repo-${id}`,
});

const response = (
	repos: ReturnType<typeof repo>[],
	ok = true,
	status = 200,
) => ({
	ok,
	status,
	json: vi.fn().mockResolvedValue(repos),
});

const accountResponse = (type: string) => ({
	ok: true,
	status: 200,
	json: vi.fn().mockResolvedValue({ type }),
});

const failedResponse = (status: number) => ({
	ok: false,
	status,
	json: vi.fn().mockResolvedValue({ message: "request failed" }),
});

const urls = (fetchMock: { mock: { calls: unknown[][] } }) =>
	fetchMock.mock.calls.map((call) => String(call[0]));

const accountUrls = (fetchMock: { mock: { calls: unknown[][] } }) =>
	urls(fetchMock).filter((url) => !url.includes("/repos"));

const projectsBlock = (perPage = 100, extra = {}) => [
	{
		name: "projects_page",
		content: {
			github_username: "octocat",
			sort: "updated",
			per_page: perPage,
			...extra,
		},
	},
];

describe("formatListDate", () => {
	it("formats a UTC timestamp as a short month/day without year", () => {
		expect(formatListDate("2026-08-01T00:00:00Z")).toBe("Aug 1");
	});
	it("returns an empty string for missing or invalid values", () => {
		expect(formatListDate()).toBe("");
		expect(formatListDate("not-a-date")).toBe("");
	});
});

describe("public server data cache policies", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("uses explicit 24 hour list, detail, sitemap, site-block, and profile policies", async () => {
		serverRequestMock
			.mockResolvedValueOnce({ items: [] })
			.mockResolvedValueOnce({ id: 42 })
			.mockResolvedValueOnce({ items: [] })
			.mockResolvedValueOnce([])
			.mockResolvedValueOnce([]);

		await getArticlePage(2, 10);
		await getArticle("42");
		await getSitemapArticlePage(3, 100);
		await getPublicProfile();

		expect(serverRequestMock.mock.calls).toEqual([
			[
				"/api/articles?page=2&per_page=10",
				{
					cache: "force-cache",
					next: { revalidate: 86400, tags: ["articles:list"] },
				},
			],
			[
				"/api/articles/42",
				{
					cache: "force-cache",
					next: { revalidate: 86400, tags: ["article:42"] },
				},
			],
			[
				"/api/articles?page=3&per_page=100",
				{
					cache: "force-cache",
					next: { revalidate: 86400, tags: ["articles:list", "sitemap"] },
				},
			],
			[
				"/api/site-blocks",
				{
					cache: "force-cache",
					next: { revalidate: 86400, tags: ["site-blocks"] },
				},
			],
			[
				"/api/avatars",
				{
					cache: "force-cache",
					next: { revalidate: 86400, tags: ["profile"] },
				},
			],
		]);
	});

	it("keeps storage key path separators in current avatar URLs", async () => {
		serverRequestMock.mockResolvedValueOnce([]).mockResolvedValueOnce([
			{
				id: 1,
				filename: "avatars/avatar 1.webp",
				is_current: true,
			},
		]);

		const profile = await getPublicProfile();

		expect(profile.avatarUrl).toBe("/api/avatars/file/avatars/avatar%201.webp");
	});
});

describe("getProjects", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		clearProjectsStaleFallback();
		serverRequestMock.mockResolvedValue(projectsBlock());
	});

	afterEach(() => vi.unstubAllGlobals());

	it("fetches and maps every GitHub repository across cached pages", async () => {
		serverRequestMock.mockResolvedValue(
			projectsBlock(100, { github_sources: ["octocat"] }),
		);
		const firstPage = Array.from({ length: 100 }, (_, index) =>
			repo(index + 1),
		);
		const secondPage = Array.from({ length: 5 }, (_, index) =>
			repo(index + 101),
		);
		const fetchMock = vi.fn((url: string) =>
			Promise.resolve(
				url.includes("/repos")
					? url.endsWith("&page=1")
						? response(firstPage)
						: response(secondPage)
					: accountResponse("User"),
			),
		);
		vi.stubGlobal("fetch", fetchMock);

		const result = await getProjects();

		const repoCalls = fetchMock.mock.calls.filter((call) =>
			String(call[0]).includes("/repos"),
		);
		expect(repoCalls).toHaveLength(2);
		expect(String(repoCalls[0][0])).toContain("per_page=100&page=1");
		expect(String(repoCalls[1][0])).toContain("per_page=100&page=2");
		expect(fetchMock).toHaveBeenCalledWith(
			expect.stringContaining("per_page=100&page=1"),
			expect.objectContaining({
				cache: "force-cache",
				next: { revalidate: 10800, tags: ["projects"] },
			}),
		);
		expect(accountUrls(fetchMock)).toEqual(["https://api.github.com/users/octocat"]);
		expect(result.error).toBe("");
		expect(result.stale).toBe(false);
		expect(result.projects).toHaveLength(105);
		expect(result.projects[0]).toMatchObject({
			id: 105,
			name: "repo-105",
			description: "暂无描述",
			tags: ["next", "react", "go"],
			stars: 105,
			forks: 106,
			url: "https://github.com/octocat/repo-105",
		});
	});

	it("serves the last complete project set when a refresh fails", async () => {
		serverRequestMock.mockResolvedValue(projectsBlock(2));
		let firstPageCalls = 0;
		const fetchMock = vi.fn((url: string) => {
			if (!url.includes("/repos")) return Promise.resolve(accountResponse("User"));
			if (url.endsWith("&page=2")) return Promise.resolve(response([]));
			firstPageCalls += 1;
			return Promise.resolve(
				firstPageCalls === 1
					? response([repo(1), repo(2)])
					: failedResponse(503),
			);
		});
		vi.stubGlobal("fetch", fetchMock);

		await expect(getProjects()).resolves.toMatchObject({
			stale: false,
			error: "",
			projects: [{ id: 2 }, { id: 1 }],
		});
		await expect(getProjects()).resolves.toMatchObject({
			stale: true,
			error: "",
			projects: [{ id: 2 }, { id: 1 }],
		});
	});

	it("returns an observable error when no stale result exists", async () => {
		const firstPage = Array.from({ length: 100 }, (_, index) =>
			repo(index + 1),
		);
		vi.stubGlobal(
			"fetch",
			vi.fn((url: string) =>
				Promise.resolve(
					url.includes("/repos")
						? url.endsWith("&page=1")
							? response(firstPage)
							: failedResponse(503)
						: accountResponse("User"),
				),
			),
		);

		await expect(getProjects()).resolves.toMatchObject({
			projects: [],
			stale: false,
			error: "GitHub API error: 503",
		});
	});

	it("prefixes organization repos with the source name even when the users repos endpoint answers 200", async () => {
		serverRequestMock.mockResolvedValue(
			projectsBlock(100, { github_sources: ["UN-Self"] }),
		);
		const orgRepo = { ...repo(9), name: "unself" };
		const fetchMock = vi.fn((url: string) =>
			Promise.resolve(
				url.includes("/repos")
					? response([orgRepo])
					: accountResponse("Organization"),
			),
		);
		vi.stubGlobal("fetch", fetchMock);

		const result = await getProjects();

		expect(urls(fetchMock)).toHaveLength(2);
		expect(accountUrls(fetchMock)).toEqual([
			"https://api.github.com/users/UN-Self",
		]);
		expect(urls(fetchMock)).toContain(
			"https://api.github.com/users/UN-Self/repos?sort=updated&per_page=100&page=1",
		);
		expect(result.error).toBe("");
		expect(result.projects).toHaveLength(1);
		expect(result.projects[0]).toMatchObject({
			id: 9,
			name: "UN-Self/unself",
			url: "https://github.com/octocat/repo-9",
		});
	});

	it("keeps user account repo names unprefixed", async () => {
		serverRequestMock.mockResolvedValue(
			projectsBlock(100, { github_sources: ["octocat"] }),
		);
		const fetchMock = vi.fn((url: string) =>
			Promise.resolve(
				url.includes("/repos")
					? response([repo(1)])
					: accountResponse("User"),
			),
		);
		vi.stubGlobal("fetch", fetchMock);

		const result = await getProjects();

		expect(accountUrls(fetchMock)).toEqual([
			"https://api.github.com/users/octocat",
		]);
		expect(result.projects[0].name).toBe("repo-1");
	});

	it("still lists repos without a prefix when the account type lookup fails", async () => {
		serverRequestMock.mockResolvedValue(
			projectsBlock(100, { github_sources: ["octocat"] }),
		);
		const fetchMock = vi.fn((url: string) =>
			Promise.resolve(
				url.includes("/repos")
					? response([repo(1)])
					: failedResponse(404),
			),
		);
		vi.stubGlobal("fetch", fetchMock);

		const result = await getProjects();

		expect(accountUrls(fetchMock)).toEqual([
			"https://api.github.com/users/octocat",
		]);
		expect(result.error).toBe("");
		expect(result.projects).toHaveLength(1);
		expect(result.projects[0].name).toBe("repo-1");
	});

	it("merges repos across sources, dedupes by repo id, and keeps star descending order", async () => {
		serverRequestMock.mockResolvedValue(
			projectsBlock(100, { github_sources: ["octocat", "UN-Self"] }),
		);
		const fetchMock = vi.fn((url: string) => {
			if (url === "https://api.github.com/users/octocat")
				return Promise.resolve(accountResponse("User"));
			if (url === "https://api.github.com/users/UN-Self")
				return Promise.resolve(accountResponse("Organization"));
			if (url.includes("/users/octocat/repos"))
				return Promise.resolve(response([repo(1), repo(9)]));
			return Promise.resolve(response([repo(9), repo(3)]));
		});
		vi.stubGlobal("fetch", fetchMock);

		const result = await getProjects();

		expect(
			urls(fetchMock).filter((url) => url.includes("/repos")),
		).toEqual([
			expect.stringContaining("users/octocat/repos"),
			expect.stringContaining("users/UN-Self/repos"),
		]);
		expect(accountUrls(fetchMock)).toEqual([
			"https://api.github.com/users/octocat",
			"https://api.github.com/users/UN-Self",
		]);
		expect(result.projects.map((project) => project.id)).toEqual([9, 3, 1]);
		expect(result.projects[0].name).toBe("repo-9");
		expect(result.projects[1].name).toBe("UN-Self/repo-3");
		expect(result.projects[2].name).toBe("repo-1");
	});

	it("does not request extra sources and falls back to github_username when github_sources is empty", async () => {
		serverRequestMock.mockResolvedValue(
			projectsBlock(100, { github_sources: [] }),
		);
		const fetchMock = vi.fn((url: string) =>
			Promise.resolve(
				url.includes("/repos")
					? response([repo(1)])
					: accountResponse("User"),
			),
		);
		vi.stubGlobal("fetch", fetchMock);

		const result = await getProjects();

		expect(
			urls(fetchMock).filter((url) => url.includes("/repos")),
		).toEqual([
			expect.stringContaining("https://api.github.com/users/octocat/repos"),
		]);
		expect(result.projects).toHaveLength(1);
		expect(result.error).toBe("");
	});
});
