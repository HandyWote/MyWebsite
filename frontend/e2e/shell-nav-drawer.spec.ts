import { expect, test } from "@playwright/test";

// 窄屏导航（工单：文章页响应式）：导航默认折叠在左侧抽屉里，
// 文章详情抽屉给文章列表，其他页面给分区导航；桌面侧栏保持内联。

test("mobile: article nav is collapsed in a left drawer", async ({
	page,
}, testInfo) => {
	test.skip(testInfo.project.name !== "mobile-chrome");

	await page.goto("/articles/101");
	const trigger = page.getByRole("button", { name: "打开导航" });
	await expect(trigger).toBeVisible();
	await expect(trigger).toHaveAttribute("aria-expanded", "false");
	await expect(page.locator("#screen-host aside")).toBeHidden();

	const nextArticle = page.getByRole("link", {
		name: /Progressive Scene Loading/,
	});
	await expect(nextArticle).toHaveCount(0);

	await trigger.click();
	await expect(nextArticle).toBeVisible();
	await nextArticle.click();

	await expect(page).toHaveURL(/\/articles\/102$/);
	await expect(
		page.getByRole("link", { name: /Progressive Scene Loading/ }),
	).toHaveCount(0);
});

test("mobile: explorer nav is reachable from the drawer", async ({
	page,
}, testInfo) => {
	test.skip(testInfo.project.name !== "mobile-chrome");

	await page.goto("/articles");
	await expect(page.locator("#screen-host aside")).toBeHidden();

	await page.getByRole("button", { name: "打开导航" }).click();
	await expect(page.getByRole("link", { name: "articles" })).toBeVisible();
	await expect(page.getByRole("link", { name: "friends" })).toBeVisible();
});

test("desktop: sidebar stays inline and has no drawer trigger", async ({
	page,
}, testInfo) => {
	test.skip(testInfo.project.name === "mobile-chrome");

	await page.goto("/articles");
	await expect(page.locator("#screen-host aside")).toBeVisible({
		timeout: 45_000,
	});
	await expect(
		page.getByRole("button", { name: "打开导航" }),
	).toHaveCount(0);
});
