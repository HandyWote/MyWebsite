import { expect, test, type Page, type TestInfo } from "@playwright/test";

// P1 登录体系端到端：终端 login / logout / whoami + /auth/callback 回跳。
// 运行在普通 DOM 布局（mobile / wide-touch）；桌面 3D 投影中的终端交互
// 由 public-experience.spec.ts 的 cd 导航覆盖。
// mock backend（e2e/mock-backend.mjs）模拟 GitHub OAuth：
// authorize 直接 302 回站内 /auth/callback，exchange 签发固定 token 并回传 redirect_to。

const host = (page: Page) => page.locator("#screen-host");

const terminalInput = (page: Page) => host(page).getByLabel("Terminal command");

async function runTerminal(page: Page, command: string) {
	const input = terminalInput(page);
	await input.fill(command);
	await input.press("Enter");
}

test.afterEach(async ({ request }) => {
	// 还原 mock 配置，避免影响其他测试。
	await request.post("/api/__mock/config", {
		data: { github_enabled: true, github_role: "member" },
	});
});

test("guest terminal: whoami/logout report not logged in, help lists auth commands", async ({
	page,
}, testInfo: TestInfo) => {
	test.skip(testInfo.project.name === "desktop-chrome");
	await page.goto("/articles");
	await expect(terminalInput(page)).toBeVisible();
	await expect(host(page)).toContainText("guest@~/app/articles $");

	await runTerminal(page, "whoami");
	await expect(host(page)).toContainText("not logged in");

	await runTerminal(page, "logout");
	await expect(host(page)).toContainText("not logged in");

	await runTerminal(page, "help");
	await expect(host(page)).toContainText(
		"  login              sign in with GitHub",
	);
	await expect(host(page)).toContainText("  logout             sign out");
	await expect(host(page)).toContainText("  whoami             show current user");
});

test("login redirects through the GitHub flow and returns to the source page signed in", async ({
	page,
}, testInfo: TestInfo) => {
	test.skip(testInfo.project.name === "desktop-chrome");
	await page.goto("/articles?tab=1");
	await expect(terminalInput(page)).toBeVisible();

	await runTerminal(page, "login");
	// mock authorize 302 → /auth/callback?code=… → exchange → 跳回来源页（保留 query）。
	// （"opening GitHub authorization…" 是瞬时输出：跳转同步发生，e2e 不断言，单测已覆盖。）
	await expect(page).toHaveURL(/\/articles\?tab=1$/, { timeout: 20_000 });
	await expect(host(page)).toContainText("e2e-github-user@~/app/articles $");

	await runTerminal(page, "whoami");
	await expect(host(page)).toContainText("e2e-github-user (github)");

	await runTerminal(page, "login");
	await expect(host(page)).toContainText(
		"already logged in as e2e-github-user, use logout first",
	);
});

test("whoami reports admin when the signed-in GitHub account is an administrator", async ({
	page,
}, testInfo: TestInfo) => {
	test.skip(testInfo.project.name === "desktop-chrome");
	await page.request.post("/api/__mock/config", {
		data: { github_role: "admin" },
	});
	await page.goto("/");
	await expect(terminalInput(page)).toBeVisible();

	await runTerminal(page, "login");
	await expect(host(page)).toContainText("e2e-github-user@~/app $", {
		timeout: 20_000,
	});

	await runTerminal(page, "whoami");
	await expect(host(page)).toContainText("e2e-github-user (admin)");
});

test("logout clears an existing session and reverts the prompt to guest", async ({
	page,
}, testInfo: TestInfo) => {
	test.skip(testInfo.project.name === "desktop-chrome");
	await page.addInitScript(() => {
		window.localStorage.setItem("token", "mock-github-token");
	});
	await page.goto("/");
	await expect(host(page)).toContainText("e2e-github-user@~/app $");

	await runTerminal(page, "logout");
	await expect(host(page)).toContainText("logged out");
	await expect(host(page)).toContainText("guest@~/app $");

	await runTerminal(page, "whoami");
	await expect(host(page)).toContainText("not logged in");
});

test("login returns unconfigured GitHub OAuth visitors to the site error UI", async ({
	page,
}, testInfo: TestInfo) => {
	test.skip(testInfo.project.name === "desktop-chrome");
	await page.request.post("/api/__mock/config", {
		data: { github_enabled: false },
	});
	await page.goto("/");
	await expect(terminalInput(page)).toBeVisible();

	await runTerminal(page, "login");
	// 未配置降级：authorize 302 回站内 /auth/callback?error=not_configured，
	// 由回调页的错误 UI 接管（不再展示后端裸 JSON）。
	await expect(page).toHaveURL(/\/auth\/callback\?error=not_configured/, {
		timeout: 15_000,
	});
	await expect(page.getByText("github sign-in is not configured")).toBeVisible();
	// 裸 JSON 是这条降级路径的老行为，必须彻底消失。
	await expect(page.locator("body")).not.toContainText(
		'"github oauth not configured"',
	);
});
