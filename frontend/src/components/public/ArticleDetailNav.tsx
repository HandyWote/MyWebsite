"use client";

import Link from "next/link";
import { Box, Typography } from "@mui/material";
import { navButtonSx, type ShellArticle } from "./shellUtils";
import { monoFont } from "@/theme/sx";

export function ArticleDetailNav({
	articles = [],
	currentId,
	loading = false,
	showHeading = true,
}: {
	articles?: ShellArticle[];
	currentId?: number | string;
	loading?: boolean;
	/** 抽屉里已有自己的标题栏，避免重复渲染 "articles"。 */
	showHeading?: boolean;
}) {
	return (
		<Box sx={{ p: 1.5 }}>
			{showHeading && (
				<Typography
					component="div"
					sx={{
						fontFamily: monoFont,
						color: "text.disabled",
						fontSize: "0.75rem",
						mb: 1.25,
					}}
				>
					articles
				</Typography>
			)}

			{loading ? (
				<Typography
					sx={{
						fontFamily: monoFont,
						color: "text.disabled",
						fontSize: "0.75rem",
					}}
				>
					loading...
				</Typography>
			) : (
				<Box sx={{ display: "flex", flexDirection: "column", gap: 0.25 }}>
					{articles.map((article) => {
						const active = String(article.id) === String(currentId);
						return (
							<Box
								component={Link}
								href={`/articles/${article.id}`}
								key={article.id}
								data-active={active ? "true" : "false"}
								sx={navButtonSx(active, { fontSize: "0.75rem" })}
							>
								<Box
									component="span"
									sx={{ color: active ? "primary.main" : "text.disabled" }}
								>
									{active ? "▸" : ""}
								</Box>
								<Box
									component="span"
									sx={{
										overflow: "hidden",
										textOverflow: "ellipsis",
										whiteSpace: "nowrap",
									}}
								>
									{article.title}
								</Box>
							</Box>
						);
					})}
				</Box>
			)}
		</Box>
	);
}
