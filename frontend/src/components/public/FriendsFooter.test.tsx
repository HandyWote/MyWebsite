import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FriendsFooter from "./FriendsFooter";
import type { SessionState } from "@/hooks/useSession";

const { sessionMock } = vi.hoisted(() => ({
	sessionMock: {
		status: "guest" as SessionState["status"],
		user: null,
		login: vi.fn(),
		logout: vi.fn(),
		refresh: vi.fn(),
	},
}));

vi.mock("@/hooks/useSession", () => ({ useSession: () => sessionMock }));

describe("FriendsFooter", () => {
	beforeEach(() => {
		sessionMock.status = "guest";
		sessionMock.user = null;
	});

	it("asks guests to log in", () => {
		render(<FriendsFooter />);

		expect(
			screen.getByText("login with github to get listed."),
		).toBeInTheDocument();
		expect(screen.queryByText("you are listed.")).not.toBeInTheDocument();
	});

	it("tells signed-in users they are listed", () => {
		sessionMock.status = "authed";

		render(<FriendsFooter />);

		expect(screen.getByText("you are listed.")).toBeInTheDocument();
		expect(
			screen.queryByText("login with github to get listed."),
		).not.toBeInTheDocument();
	});
});
