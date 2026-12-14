import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { MobileShellNav } from "./MobileShellNav";

const articles = [
	{ id: 3, title: "Go 与 Gin 实践" },
	{ id: 7, title: "Next.js 数据流" },
];

describe("MobileShellNav", () => {
	it("keeps the nav collapsed until the trigger is used", () => {
		render(
			<MobileShellNav
				articles={articles}
				currentArticleId={7}
				detail
				activePath="/articles/7"
			/>,
		);

		const trigger = screen.getByRole("button", { name: "打开导航" });
		expect(trigger).toHaveAttribute("aria-expanded", "false");
		expect(
			screen.queryByRole("link", { name: /Next.js 数据流/ }),
		).not.toBeInTheDocument();
	});

	it("shows the article list with the current article marked after opening", async () => {
		const user = userEvent.setup();
		render(
			<MobileShellNav
				articles={articles}
				currentArticleId={7}
				detail
				activePath="/articles/7"
			/>,
		);

		await user.click(screen.getByRole("button", { name: "打开导航" }));

		const links = screen.getAllByRole("link");
		expect(links).toHaveLength(2);
		const activeLink = links.find((link) =>
			link.textContent?.includes("Next.js 数据流"),
		);
		expect(activeLink).toHaveAttribute("data-active", "true");
		expect(activeLink).toHaveAttribute("href", "/articles/7");
	});

	it("closes the drawer after picking an article", async () => {
		const user = userEvent.setup();
		render(
			<MobileShellNav
				articles={articles}
				currentArticleId={7}
				detail
				activePath="/articles/7"
			/>,
		);

		await user.click(screen.getByRole("button", { name: "打开导航" }));
		await user.click(screen.getByRole("link", { name: /Go 与 Gin 实践/ }));

		await waitFor(() =>
			expect(
				screen.queryByRole("link", { name: /Go 与 Gin 实践/ }),
			).not.toBeInTheDocument(),
		);
	});

	it("shows the explorer nav on non-detail pages", async () => {
		const user = userEvent.setup();
		render(
			<MobileShellNav
				articles={articles}
				detail={false}
				activePath="/articles"
			/>,
		);

		await user.click(screen.getByRole("button", { name: "打开导航" }));

		expect(screen.getByRole("link", { name: /articles/ })).toHaveAttribute(
			"href",
			"/articles",
		);
		expect(screen.getByRole("link", { name: /projects/ })).toHaveAttribute(
			"href",
			"/projects",
		);
		expect(screen.getByRole("link", { name: /friends/ })).toHaveAttribute(
			"href",
			"/friends",
		);
	});

	it("can be closed explicitly", async () => {
		const user = userEvent.setup();
		render(
			<MobileShellNav
				articles={articles}
				currentArticleId={7}
				detail
				activePath="/articles/7"
			/>,
		);

		await user.click(screen.getByRole("button", { name: "打开导航" }));
		await user.click(screen.getByRole("button", { name: "关闭导航" }));

		await waitFor(() =>
			expect(
				screen.queryByRole("link", { name: /Next.js 数据流/ }),
			).not.toBeInTheDocument(),
		);
	});
});
