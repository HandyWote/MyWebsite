import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import FriendsPage from "./page";

const { getFriendsMock } = vi.hoisted(() => ({
	getFriendsMock: vi.fn(),
}));

vi.mock("@/api/publicApi.server", () => ({
	getFriends: getFriendsMock,
}));
vi.mock("next/server", () => ({ connection: vi.fn() }));
vi.mock("@/components/public/PublicShell", () => ({
	PublicShell: ({ children }: { children: ReactNode }) => (
		<main>{children}</main>
	),
}));
vi.mock("@/components/public/RevealList", () => ({
	RevealList: ({ children }: { children: ReactNode }) => (
		<div data-testid="reveal-list">{children}</div>
	),
}));
vi.mock("@/components/public/FriendsFooter", () => ({
	FriendsFooter: () => <footer data-testid="friends-footer" />,
}));

const friends = [
	{
		display_name: "Octo Cat",
		avatar_url: "https://avatars.example.com/octocat.png",
		link: "https://octocat.example.com",
	},
	{
		display_name: "Newer Friend",
		avatar_url: "https://avatars.example.com/newer.png",
		link: "https://github.com/newer",
	},
];

describe("FriendsPage", () => {
	it("renders the friends list in the order returned by the backend", async () => {
		getFriendsMock.mockResolvedValue({ friends, error: "" });

		const { container } = render(await FriendsPage());

		expect(screen.getByText("$ ls -la ./friends/")).toBeInTheDocument();
		expect(screen.getByText("found 2 friends")).toBeInTheDocument();

		const headings = screen.getAllByRole("heading").map((node) => node.textContent);
		expect(headings).toEqual(["Octo Cat", "Newer Friend"]);

		const link = screen.getByRole("link", { name: /Octo Cat/ });
		expect(link).toHaveAttribute("href", "https://octocat.example.com");
		expect(link).toHaveAttribute("target", "_blank");
		expect(link).toHaveAttribute("rel", "noreferrer");
		expect(
			screen.getByText("https://octocat.example.com"),
		).toBeInTheDocument();

		const avatars = container.querySelectorAll("img");
		expect(avatars).toHaveLength(2);
		expect(avatars[0]).toHaveAttribute(
			"src",
			"https://avatars.example.com/octocat.png",
		);

		expect(
			screen.queryByText("no friends yet. login to join the list."),
		).not.toBeInTheDocument();
		expect(screen.getByTestId("friends-footer")).toBeInTheDocument();
	});

	it("shows the ascii empty state when nobody is listed", async () => {
		getFriendsMock.mockResolvedValue({ friends: [], error: "" });

		render(await FriendsPage());

		expect(screen.getByText("found 0 friends")).toBeInTheDocument();
		expect(
			screen.getByText("no friends yet. login to join the list."),
		).toBeInTheDocument();
		expect(screen.queryAllByRole("link")).toHaveLength(0);
	});

	it("shows the error line instead of friends on failure", async () => {
		getFriendsMock.mockResolvedValue({
			friends: [],
			error: "Backend request failed",
		});

		render(await FriendsPage());

		expect(screen.getByText("error: Backend request failed")).toBeInTheDocument();
		expect(screen.queryByText("found 0 friends")).not.toBeInTheDocument();
		expect(
			screen.queryByText("no friends yet. login to join the list."),
		).not.toBeInTheDocument();
		expect(screen.queryAllByRole("link")).toHaveLength(0);
	});
});
