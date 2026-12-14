import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UserInfo } from "@/api/authApi";
import { TerminalCommandBar } from "./TerminalCommandBar";

const { pushMock, sessionMock } = vi.hoisted(() => {
	const session = {
		status: "guest",
		user: null as UserInfo | null,
		login: vi.fn(),
		logout: vi.fn(),
		refresh: vi.fn(),
	};
	return {
		pushMock: vi.fn(),
		sessionMock: session,
	};
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }));

vi.mock("@/hooks/useSession", () => ({ useSession: () => sessionMock }));

vi.mock("@/api/authApi", () => ({
	authApi: {
		buildGithubAuthorizeUrl: (redirectTo?: string) =>
			redirectTo
				? `/api/auth/github/authorize?redirect_to=${encodeURIComponent(redirectTo)}`
				: "/api/auth/github/authorize",
	},
}));

const articles = [
	{ id: 3, title: "Go 与 Gin 实践" },
	{ id: 7, title: "Next.js 数据流" },
	{ id: 11, title: "React Server Components" },
];

const input = () => screen.getByLabelText("Terminal command");
const type = (value: string) =>
	fireEvent.change(input(), { target: { value } });
const pressKey = (key: string) => fireEvent.keyDown(input(), { key });

const renderBar = (
	props: {
		commands?: string[];
		articles?: { id: number; title: string }[];
		currentArticleId?: number;
	} = {},
) =>
	render(
		<TerminalCommandBar
			cwd="~/app/articles"
			commands={["open prev", "open next", "cd projects/", "help"]}
			articles={articles}
			{...props}
		/>,
	);

describe("TerminalCommandBar", () => {
	beforeEach(() => {
		pushMock.mockReset();
		sessionMock.status = "guest";
		sessionMock.user = null;
		sessionMock.login.mockReset();
		sessionMock.logout.mockReset();
		sessionMock.refresh.mockReset();
		// 静态 location 桩：jsdom 不支持导航，href 赋值仅记录，pathname/search 可控。
		Object.defineProperty(window, "location", {
			writable: true,
			value: { pathname: "/articles", search: "?page=1", href: "" },
		});
	});

	it("shows multi-line help output", () => {
		renderBar();
		type("help");
		pressKey("Enter");
		expect(screen.getByText("Available commands:")).toBeInTheDocument();
		expect(
			screen.getByText("open <article> open article by id/title"),
		).toBeInTheDocument();
		expect(screen.getByText("help show this help")).toBeInTheDocument();
	});

	it("clears output with the clear command", () => {
		renderBar();
		type("help");
		pressKey("Enter");
		expect(screen.getByText("Available commands:")).toBeInTheDocument();
		type("clear");
		pressKey("Enter");
		expect(screen.queryByText("Available commands:")).not.toBeInTheDocument();
	});

	it("reports unknown commands", () => {
		renderBar();
		type("foobar");
		pressKey("Enter");
		expect(screen.getByText("command not found: foobar")).toBeInTheDocument();
	});

	it("navigates with cd/home commands", () => {
		renderBar();
		type("cd articles/");
		pressKey("Enter");
		expect(pushMock).toHaveBeenLastCalledWith("/articles");

		type("cd projects");
		pressKey("Enter");
		expect(pushMock).toHaveBeenLastCalledWith("/projects");

		type("home");
		pressKey("Enter");
		expect(pushMock).toHaveBeenLastCalledWith("/");

		type("cd about");
		pressKey("Enter");
		expect(pushMock).toHaveBeenLastCalledWith("/");

		type("about");
		pressKey("Enter");
		expect(pushMock).toHaveBeenLastCalledWith("/");
	});

	it("navigates to the games arcade", () => {
		renderBar();
		type("cd games/");
		pressKey("Enter");
		expect(pushMock).toHaveBeenLastCalledWith("/games");
	});

	it("lists cd routes in help output", () => {
		renderBar();
		type("help");
		pressKey("Enter");
		// 显式断言帮助文本,与 SHELL_NAV_ITEMS 注册表解耦。
		expect(screen.getByText(/^cd games\/\s+open game arcade$/)).toBeInTheDocument();
		expect(screen.getByText(/^cd articles\/\s+open article list$/)).toBeInTheDocument();
	});

	it("opens the latest article", () => {
		renderBar();
		type("open latest");
		pressKey("Enter");
		expect(pushMock).toHaveBeenCalledWith("/articles/3");
	});

	it("opens previous and next articles around the current id", () => {
		renderBar({ currentArticleId: 7 });
		type("open prev");
		pressKey("Enter");
		expect(pushMock).toHaveBeenCalledWith("/articles/3");

		pushMock.mockClear();
		type("open next");
		pressKey("Enter");
		expect(pushMock).toHaveBeenCalledWith("/articles/11");
	});

	it("reports missing previous at the first article", () => {
		renderBar({ currentArticleId: 3 });
		type("open prev");
		pressKey("Enter");
		expect(screen.getByText("no previous article")).toBeInTheDocument();
	});

	it("reports missing next at the last article", () => {
		renderBar({ currentArticleId: 11 });
		type("open next");
		pressKey("Enter");
		expect(screen.getByText("no next article")).toBeInTheDocument();
	});

	it("opens articles by numeric id", () => {
		renderBar();
		type("open 11");
		pressKey("Enter");
		expect(pushMock).toHaveBeenCalledWith("/articles/11");
	});

	it("opens articles by exact title and slug match", () => {
		renderBar();
		type("open Next.js 数据流");
		pressKey("Enter");
		expect(pushMock).toHaveBeenCalledWith("/articles/7");

		pushMock.mockClear();
		type("open next.js 数据流");
		pressKey("Enter");
		expect(pushMock).toHaveBeenCalledWith("/articles/7");
	});

	it("reports unmatched open targets", () => {
		renderBar();
		type("open 不存在的文章");
		pressKey("Enter");
		expect(
			screen.getByText("command not found: open 不存在的文章"),
		).toBeInTheDocument();
	});

	it("exits the article buffer back to the list", () => {
		renderBar({ currentArticleId: 7 });
		type("exit");
		pressKey("Enter");
		expect(pushMock).toHaveBeenCalledWith("/articles");
	});

	it("filters candidates from commands and article titles, capped at 8", () => {
		const manyArticles = Array.from({ length: 10 }, (_, index) => ({
			id: index + 1,
			title: `Article number ${index + 1}`,
		}));
		renderBar({ commands: [], articles: manyArticles });

		type("open ");
		const options = screen.getAllByRole("option");
		expect(options).toHaveLength(8);
		expect(options[0]).toHaveTextContent("Article number 1");
	});

	it("completes with Tab and cycles with ArrowDown/ArrowUp", () => {
		renderBar();
		type("open ");
		pressKey("Tab");
		expect(input()).toHaveValue("open prev");

		type("open ");
		pressKey("ArrowDown");
		pressKey("Tab");
		expect(input()).toHaveValue("open next");

		type("open ");
		pressKey("ArrowUp");
		pressKey("Tab");
		expect(input()).toHaveValue("open React Server Components");
	});

	it("highlights the active candidate with the arrow marker", () => {
		renderBar();
		type("o");
		const options = screen.getAllByRole("option");
		expect(options[0]).toHaveAttribute("aria-selected", "true");
		expect(options[0]).toHaveTextContent("▸");
		expect(options[1]).toHaveAttribute("aria-selected", "false");
		pressKey("ArrowDown");
		expect(options[1]).toHaveAttribute("aria-selected", "true");
	});

	it("executes the active candidate on Enter", () => {
		renderBar({ currentArticleId: 7 });
		type("open N");
		pressKey("Enter");
		expect(pushMock).toHaveBeenCalledWith("/articles/11");
	});

	it("executes a clicked candidate", () => {
		renderBar();
		type("o");
		fireEvent.mouseDown(screen.getByText("open React Server Components"));
		expect(pushMock).toHaveBeenCalledWith("/articles/11");
	});

	it("uses a safe default when no articles are available", () => {
		renderBar({ articles: [] });
		type("open latest");
		pressKey("Enter");
		expect(pushMock).toHaveBeenCalledWith("/articles");
	});

	describe("auth commands", () => {
		it("redirects to GitHub authorization when a guest runs login", () => {
			renderBar();
			type("login");
			pressKey("Enter");
			expect(
				screen.getByText("opening GitHub authorization…"),
			).toBeInTheDocument();
			expect(window.location.href).toBe(
				"/api/auth/github/authorize?redirect_to=%2Farticles%3Fpage%3D1",
			);
		});

		it("treats 'login github' as the GitHub flow", () => {
			renderBar();
			type("login github");
			pressKey("Enter");
			expect(window.location.href).toBe(
				"/api/auth/github/authorize?redirect_to=%2Farticles%3Fpage%3D1",
			);
		});

		it("normalizes case and whitespace for auth commands", () => {
			renderBar();
			type("  LOGIN   GITHUB ");
			pressKey("Enter");
			expect(window.location.href).toBe(
				"/api/auth/github/authorize?redirect_to=%2Farticles%3Fpage%3D1",
			);
		});

		it("rejects login when already logged in", () => {
			sessionMock.status = "authed";
			sessionMock.user = { username: "handywote", provider: "github", role: "member" };
			renderBar();
			type("login");
			pressKey("Enter");
			expect(
				screen.getByText(
					"already logged in as handywote, use logout first",
				),
			).toBeInTheDocument();
			expect(window.location.href).toBe("");
		});

		it("shows the username in the prompt when logged in", () => {
			sessionMock.status = "authed";
			sessionMock.user = { username: "handywote", provider: "github", role: "member" };
			renderBar();
			expect(
				screen.getByText("handywote@~/app/articles $"),
			).toBeInTheDocument();
		});

		it("shows the guest prompt when logged out", () => {
			renderBar();
			expect(screen.getByText("guest@~/app/articles $")).toBeInTheDocument();
		});

		it("logs out an authed session", () => {
			sessionMock.status = "authed";
			sessionMock.user = { username: "handywote", provider: "github", role: "member" };
			renderBar();
			type("logout");
			pressKey("Enter");
			expect(sessionMock.logout).toHaveBeenCalled();
			expect(screen.getByText("logged out")).toBeInTheDocument();
		});

		it("reports not logged in for logout as a guest", () => {
			renderBar();
			type("logout");
			pressKey("Enter");
			expect(sessionMock.logout).not.toHaveBeenCalled();
			expect(screen.getByText("not logged in")).toBeInTheDocument();
		});

		it("shows whoami as not logged in for a guest", () => {
			renderBar();
			type("whoami");
			pressKey("Enter");
			expect(screen.getByText("not logged in")).toBeInTheDocument();
		});

		it("shows whoami with the github provider", () => {
			sessionMock.status = "authed";
			sessionMock.user = { username: "handywote", provider: "github", role: "member" };
			renderBar();
			type("whoami");
			pressKey("Enter");
			expect(screen.getByText("handywote (github)")).toBeInTheDocument();
		});

		it("shows whoami as admin for an admin role", () => {
			sessionMock.status = "authed";
			sessionMock.user = { username: "admin", provider: "github", role: "admin" };
			renderBar();
			type("whoami");
			pressKey("Enter");
			expect(screen.getByText("admin (admin)")).toBeInTheDocument();
		});

		it("shows whoami as github for a member role", () => {
			sessionMock.status = "authed";
			sessionMock.user = { username: "handywote", provider: "github", role: "member" };
			renderBar();
			type("whoami");
			pressKey("Enter");
			expect(screen.getByText("handywote (github)")).toBeInTheDocument();
		});

		it("reports login -u as an unknown command", () => {
			renderBar();
			type("login -u");
			pressKey("Enter");
			expect(
				screen.getByText("command not found: login -u"),
			).toBeInTheDocument();
		});

		it("lists auth commands in help output", () => {
			renderBar();
			type("help");
			pressKey("Enter");
			expect(
				screen.getByText("login sign in with GitHub"),
			).toBeInTheDocument();
			expect(screen.getByText("logout sign out")).toBeInTheDocument();
			expect(
				screen.getByText("whoami show current user"),
			).toBeInTheDocument();
		});

		it("offers auth commands as tab completion candidates", () => {
			renderBar({ commands: [] });
			type("log");
			const options = screen.getAllByRole("option");
			expect(options).toHaveLength(3);
			expect(options.map((option) => option.textContent)).toEqual([
				"▸login",
				"login github",
				"logout",
			]);
			pressKey("Tab");
			expect(input()).toHaveValue("login");

			type("who");
			pressKey("Tab");
			expect(input()).toHaveValue("whoami");
		});

		it("reports unknown auth-like commands", () => {
			renderBar();
			type("login google");
			pressKey("Enter");
			expect(
				screen.getByText("command not found: login google"),
			).toBeInTheDocument();
			// 近似提示：首词是真实命令时给出口，而不是让人卡在 not found。
			expect(screen.getByText("hint: login")).toBeInTheDocument();
		});
	});

	describe("input focus", () => {
		/** 桌面精细指针（与 utils/focus 的 FINE_POINTER_MEDIA 对应）。 */
		const stubMatchMedia = (finePointer: boolean) => {
			Object.defineProperty(window, "matchMedia", {
				writable: true,
				value: (query: string) => ({
					matches: finePointer && query.includes("pointer: fine"),
					media: query,
					onchange: null,
					addEventListener: () => {},
					removeEventListener: () => {},
					addListener: () => {},
					removeListener: () => {},
					dispatchEvent: () => false,
				}),
			});
		};

		it("focuses the terminal on mount on desktop pointers", () => {
			stubMatchMedia(true);
			renderBar();

			expect(input()).toHaveFocus();
		});

		it("does not autofocus on touch-first devices", () => {
			stubMatchMedia(false);
			renderBar();

			expect(input()).not.toHaveFocus();
		});

		it("never steals focus from another field", () => {
			stubMatchMedia(true);
			function Harness({ showBar }: { showBar: boolean }) {
				return (
					<>
						<input aria-label="already focused" />
						{showBar ? (
							<TerminalCommandBar cwd="~/app" commands={[]} />
						) : null}
					</>
				);
			}
			const { rerender } = render(<Harness showBar={false} />);
			const other = screen.getByLabelText("already focused");
			other.focus();

			// 新页面的终端栏挂载时，用户正在别的输入框里打字：不许抢。
			rerender(<Harness showBar />);

			expect(other).toHaveFocus();
		});
	});
});
