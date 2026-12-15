"use client";

import { useState } from "react";
import { Box, Drawer, IconButton, Typography } from "@mui/material";
import { Menu, X } from "lucide-react";
import { ArticleDetailNav } from "./ArticleDetailNav";
import { ShellExplorerNav } from "./ShellExplorerNav";
import type { ShellArticle } from "./shellUtils";
import { monoFont } from "@/theme/sx";

/**
 * 窄屏导航：默认折叠在左侧抽屉里，桌面（md+）不渲染入口。
 * 抽屉内容按当前页语境切换：文章详情给文章列表，其他页面给分区导航。
 */
export function MobileShellNav({
	articles,
	currentArticleId,
	detail,
	activePath,
}: {
	articles: ShellArticle[];
	currentArticleId?: number;
	detail: boolean;
	activePath: string;
}) {
	const [open, setOpen] = useState(false);
	const close = () => setOpen(false);

	return (
		<>
			<IconButton
				aria-label="打开导航"
				aria-expanded={open}
				aria-haspopup="dialog"
				onClick={() => setOpen(true)}
				sx={{
					display: { xs: "inline-flex", md: "none" },
					borderRadius: 0,
					p: 0.25,
					mr: 0.5,
					color: "text.secondary",
					"&:hover": { color: "primary.main", bgcolor: "transparent" },
				}}
			>
				<Menu size={16} />
			</IconButton>
			<Drawer
				anchor="left"
				open={open}
				onClose={close}
				slotProps={{
					paper: {
						sx: {
							width: "min(84vw, 300px)",
							bgcolor: "background.default",
							backgroundImage: "none",
							borderRight: 1,
							borderColor: "divider",
						},
					},
				}}
			>
				<Box
					sx={{
						display: "flex",
						alignItems: "center",
						justifyContent: "space-between",
						px: 1.5,
						py: 0.75,
						borderBottom: 1,
						borderColor: "divider",
					}}
				>
					<Typography
						component="div"
						sx={{
							fontFamily: monoFont,
							fontSize: "0.75rem",
							color: "text.disabled",
						}}
					>
						navigation
					</Typography>
					<IconButton
						size="small"
						aria-label="关闭导航"
						onClick={close}
						sx={{
							borderRadius: 0,
							color: "text.secondary",
							"&:hover": { color: "primary.main", bgcolor: "transparent" },
						}}
					>
						<X size={16} />
					</IconButton>
				</Box>
				<Box
					sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}
					onClick={(event) => {
						if ((event.target as HTMLElement).closest("a")) close();
					}}
				>
					{detail ? (
						<ArticleDetailNav
							articles={articles}
							currentId={currentArticleId}
							showHeading={false}
						/>
					) : (
						<Box sx={{ p: 1.5 }}>
							<ShellExplorerNav activePath={activePath} />
						</Box>
					)}
				</Box>
			</Drawer>
		</>
	);
}
