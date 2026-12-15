import type { AnchorHTMLAttributes, HTMLAttributes, ReactNode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { ArticleSummary } from "@/api/types";
import { ArticleCards } from "./ArticleCards";

vi.mock("next/link", () => ({
	default: ({
		children,
		...props
	}: AnchorHTMLAttributes<HTMLAnchorElement> & { children: ReactNode }) => (
		<a {...props}>{children}</a>
	),
}));
vi.mock("framer-motion", () => ({
	motion: {
		div: ({
			children,
			initial: _initial,
			animate: _animate,
			transition: _transition,
			...props
		}: HTMLAttributes<HTMLDivElement> & {
			initial?: unknown;
			animate?: unknown;
			transition?: unknown;
		}) => <div {...props}>{children}</div>,
	},
}));

const article: ArticleSummary = {
	id: 7,
	title: "Covered article",
	category: "Engineering",
	tags: ["next"],
	read_time: "4 min",
	created_at: "2026-08-01T00:00:00Z",
};

describe("ArticleCards cover rendering", () => {
	it("renders the cover thumbnail when cover_url is present", () => {
		render(
			<ArticleCards
				articles={[
					{
						...article,
						cover_url: "https://s3.unself.cn/web/articles/covered.webp",
					},
				]}
			/>,
		);

		const img = screen.getByRole("img", { name: "Covered article" });
		expect(img).toHaveAttribute(
			"src",
			"https://s3.unself.cn/web/articles/covered.webp",
		);
		expect(img).toHaveAttribute("loading", "lazy");
		expect(screen.getByText("▸ Covered article")).toBeInTheDocument();
		expect(screen.getByText(/Engineering · 4 min/)).toBeInTheDocument();
		expect(screen.getByRole("link")).toHaveAttribute("href", "/articles/7");
	});

	it("renders no image when cover_url is absent", () => {
		render(<ArticleCards articles={[article]} />);

		expect(screen.queryByRole("img")).toBeNull();
		expect(screen.getByText("▸ Covered article")).toBeInTheDocument();
		expect(screen.getByText(/Aug 1/)).toBeInTheDocument();
		expect(screen.getByText(/Engineering · 4 min/)).toBeInTheDocument();
		expect(screen.getByRole("link")).toHaveAttribute("href", "/articles/7");
	});
});
