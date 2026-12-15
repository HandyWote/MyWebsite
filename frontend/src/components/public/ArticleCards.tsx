"use client";

import { Typography } from "@mui/material";
import type { ArticleSummary } from "@/api/types";
import { LinkCard } from "@/components/pixel";
import {
	articleCardCoverMetaSx,
	articleCardDateSx,
	articleCardMetaSx,
} from "@/theme/sx";
import { RevealList } from "./RevealList";

function formatListDate(value?: string): string {
	if (!value) return "";
	const parsed = new Date(value);
	if (Number.isNaN(parsed.getTime())) return "";
	return new Intl.DateTimeFormat("en-US", {
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	}).format(parsed);
}

export function ArticleCards({ articles }: { articles: ArticleSummary[] }) {
	return (
		<RevealList gap={1.5} direction="left" stagger={0.08}>
			{articles.map((article) => {
				const category =
					article.category ||
					(typeof article.tags === "string"
						? article.tags
						: article.tags?.[0]) ||
					"";
				const readTime = article.read_time || "5 min read";
				const date = formatListDate(article.created_at);
				const meta = `${category}${readTime ? ` · ${readTime}` : ""}`;
				const cover = article.cover_url;
				return (
					<LinkCard
						key={article.id}
						href={`/articles/${article.id}`}
						className="article-card-link"
						title={`▸ ${article.title}`}
						cover={cover}
						coverAlt={article.title}
						leading={
							cover ? undefined : (
								<Typography
									component="time"
									dateTime={article.created_at}
									sx={articleCardDateSx}
								>
									{date}
								</Typography>
							)
						}
					>
						{cover ? (
							<Typography
								component="time"
								dateTime={article.created_at}
								sx={articleCardCoverMetaSx}
							>
								{[date, category, readTime].filter(Boolean).join(" · ")}
							</Typography>
						) : (
							<Typography component="div" sx={articleCardMetaSx}>
								{meta}
							</Typography>
						)}
					</LinkCard>
				);
			})}
		</RevealList>
	);
}
