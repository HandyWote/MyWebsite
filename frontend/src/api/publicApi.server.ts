import "server-only";

import { getBlockContent, SITE_BLOCK_DEFAULTS } from "@/config/siteBlocks";
import {
	articleCacheTag,
	CACHE_TAGS,
	friendsCachePolicy,
	projectsCachePolicy,
	publicDataPolicy,
	type DataCachePolicy,
} from "./cache";
import { API_ENDPOINTS } from "./endpoints";
import { serverRequest, type ServerRequestInit } from "./server";
import type {
	Article,
	ArticlePage,
	Avatar,
	Friend,
	GitHubRepo,
	Project,
	SiteBlock,
} from "./types";

const DEFAULT_AVATAR = "/avatar.webp";
const MAX_GITHUB_REPO_PAGES = 100;
const staleProjects = new Map<string, Project[]>();

function cachedServerRequest<T>(
	endpoint: string,
	policy: DataCachePolicy,
): Promise<T> {
	return serverRequest<T>(endpoint, {
		cache: "force-cache",
		next: policy,
	});
}

export async function getPublicProfile() {
	try {
		const [blocks, avatars] = await Promise.all([
			cachedServerRequest<SiteBlock[]>(
				API_ENDPOINTS.PUBLIC.SITE_BLOCKS,
				publicDataPolicy(CACHE_TAGS.siteBlocks),
			),
			cachedServerRequest<Avatar[]>(
				API_ENDPOINTS.PUBLIC.AVATARS,
				publicDataPolicy(CACHE_TAGS.profile),
			),
		]);
		const currentAvatar = avatars.find((avatar) => avatar.is_current);
		return {
			home: getBlockContent(blocks, "home"),
			sidebar: getBlockContent(blocks, "sidebar"),
			avatarUrl: currentAvatar
				? API_ENDPOINTS.PUBLIC.AVATAR_FILE(currentAvatar.filename)
				: DEFAULT_AVATAR,
		};
	} catch {
		return {
			home: { ...SITE_BLOCK_DEFAULTS.home },
			sidebar: { ...SITE_BLOCK_DEFAULTS.sidebar },
			avatarUrl: DEFAULT_AVATAR,
		};
	}
}

export async function getArticlePage(
	page = 1,
	perPage = 10,
): Promise<ArticlePage> {
	return cachedServerRequest<ArticlePage>(
		`${API_ENDPOINTS.PUBLIC.ARTICLES}?page=${page}&per_page=${perPage}`,
		publicDataPolicy(CACHE_TAGS.articleList),
	);
}

export async function getSitemapArticlePage(
	page = 1,
	perPage = 100,
): Promise<ArticlePage> {
	return cachedServerRequest<ArticlePage>(
		`${API_ENDPOINTS.PUBLIC.ARTICLES}?page=${page}&per_page=${perPage}`,
		publicDataPolicy(CACHE_TAGS.articleList, CACHE_TAGS.sitemap),
	);
}

export async function getArticle(id: string): Promise<Article> {
	return cachedServerRequest<Article>(
		API_ENDPOINTS.PUBLIC.ARTICLE_DETAIL(id),
		publicDataPolicy(articleCacheTag(id)),
	);
}

export async function getArticlesPageConfig() {
	try {
		const blocks = await cachedServerRequest<SiteBlock[]>(
			API_ENDPOINTS.PUBLIC.SITE_BLOCKS,
			publicDataPolicy(CACHE_TAGS.siteBlocks),
		);
		return getBlockContent(blocks, "articles_page");
	} catch {
		return { ...SITE_BLOCK_DEFAULTS.articles_page };
	}
}

export async function getFriends() {
	try {
		const friends = await cachedServerRequest<Friend[]>(
			API_ENDPOINTS.PUBLIC.FRIENDS,
			friendsCachePolicy,
		);
		return {
			friends: friends.filter((friend) => friend.link),
			error: "",
		};
	} catch (error) {
		return {
			friends: [] as Friend[],
			error: error instanceof Error ? error.message : "unable to load friends",
		};
	}
}

export function formatServerDate(value?: string): string {
	if (!value) return "";
	const parsed = new Date(value);
	if (Number.isNaN(parsed.getTime())) return "";
	return new Intl.DateTimeFormat("en-US", {
		year: "numeric",
		month: "short",
		day: "2-digit",
		timeZone: "UTC",
	}).format(parsed);
}

/** 列表用短日期（无年份），如 "Aug 1"；实现参考 formatServerDate。 */
export function formatListDate(value?: string): string {
	if (!value) return "";
	const parsed = new Date(value);
	if (Number.isNaN(parsed.getTime())) return "";
	return new Intl.DateTimeFormat("en-US", {
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	}).format(parsed);
}

function mapRepo(repo: GitHubRepo): Project {
	return {
		id: repo.id,
		name: repo.name,
		description: repo.description || "暂无描述",
		tags: repo.topics?.slice(0, 3) || (repo.language ? [repo.language] : []),
		stars: repo.stargazers_count,
		forks: repo.forks_count,
		updatedAt: formatServerDate(repo.updated_at),
		url: repo.html_url,
	};
}

const GIT_HUB_REQUEST_INIT: ServerRequestInit = {
	cache: "force-cache",
	next: projectsCachePolicy,
	headers: {
		Accept: "application/vnd.github+json",
		"User-Agent": "HandyWote-Portfolio",
	},
};

async function fetchGitHubRepoPage(
	resourcePath: string,
	sort: string,
	perPage: number,
	page: number,
): Promise<GitHubRepo[]> {
	const response = await fetch(
		`https://api.github.com/${resourcePath}?sort=${encodeURIComponent(sort)}&per_page=${perPage}&page=${page}`,
		GIT_HUB_REQUEST_INIT,
	);
	if (!response.ok) throw new Error(`GitHub API error: ${response.status}`);
	const repos = (await response.json()) as unknown;
	if (!Array.isArray(repos))
		throw new Error("GitHub API returned an invalid repository list");
	return repos as GitHubRepo[];
}

async function collectRepoPages(
	fetchPage: (page: number) => Promise<GitHubRepo[]>,
	perPage: number,
): Promise<GitHubRepo[]> {
	const repos: GitHubRepo[] = [];
	for (let page = 1; page <= MAX_GITHUB_REPO_PAGES; page += 1) {
		const pageRepos = await fetchPage(page);
		repos.push(...pageRepos);
		if (pageRepos.length < perPage) break;
	}
	return repos;
}

async function fetchGitHubAccountType(source: string): Promise<string> {
	try {
		const response = await fetch(
			`https://api.github.com/users/${encodeURIComponent(source.trim())}`,
			GIT_HUB_REQUEST_INIT,
		);
		if (!response.ok) return "";
		const account = (await response.json()) as { type?: unknown };
		return typeof account?.type === "string" ? account.type : "";
	} catch {
		return "";
	}
}

async function fetchGitHubSourceRepos(
	source: string,
	sort: string,
	perPage: number,
): Promise<GitHubRepo[]> {
	const name = encodeURIComponent(source.trim());
	const [repos, accountType] = await Promise.all([
		collectRepoPages(
			(page) => fetchGitHubRepoPage(`users/${name}/repos`, sort, perPage, page),
			perPage,
		),
		fetchGitHubAccountType(source),
	]);
	if (accountType !== "Organization") return repos;
	return repos.map((repo) => ({
		...repo,
		name: `${source.trim()}/${repo.name}`,
	}));
}

export function clearProjectsStaleFallback(): void {
	staleProjects.clear();
}

export async function getProjects() {
	let config = { ...SITE_BLOCK_DEFAULTS.projects_page };
	try {
		const blocks = await cachedServerRequest<SiteBlock[]>(
			API_ENDPOINTS.PUBLIC.SITE_BLOCKS,
			publicDataPolicy(CACHE_TAGS.siteBlocks),
		);
		config = getBlockContent(blocks, "projects_page");
	} catch {
		config = { ...SITE_BLOCK_DEFAULTS.projects_page };
	}
	const sources = (Array.isArray(config.github_sources) ? config.github_sources : [])
		.map((source) => String(source || "").trim())
		.filter(Boolean);
	if (sources.length === 0) {
		sources.push(
			String(
				config.github_username ||
					SITE_BLOCK_DEFAULTS.projects_page.github_username,
			),
		);
	}
	const sort = String(config.sort || SITE_BLOCK_DEFAULTS.projects_page.sort);
	const perPage = Math.min(100, Math.max(1, Number(config.per_page) || 100));
	const cacheKey = `${sources.join(",")}:${sort}:${perPage}`;
	try {
		const repos: GitHubRepo[] = [];
		const seenRepoIds = new Set<number>();
		for (const source of sources) {
			for (const repo of await fetchGitHubSourceRepos(source, sort, perPage)) {
				if (seenRepoIds.has(repo.id)) continue;
				seenRepoIds.add(repo.id);
				repos.push(repo);
			}
		}
		const projects = repos.map(mapRepo).sort((a, b) => b.stars - a.stars);
		staleProjects.set(cacheKey, projects);
		return { config, projects, error: "", stale: false };
	} catch (error) {
		const fallback = staleProjects.get(cacheKey);
		if (fallback) {
			return { config, projects: fallback, error: "", stale: true };
		}
		return {
			config,
			projects: [],
			error: error instanceof Error ? error.message : String(config.error_text),
			stale: false,
		};
	}
}
