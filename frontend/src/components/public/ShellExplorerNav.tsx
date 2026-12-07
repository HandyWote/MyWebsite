import Link from "next/link";
import { Box } from "@mui/material";
import { navButtonSx, SHELL_NAV_ITEMS } from "./shellUtils";

/**
 * 站内分区导航（explorer）。桌面侧栏和窄屏抽屉共用同一份渲染，
 * 避免两处各维护一套链接与高亮逻辑。
 */
export function ShellExplorerNav({ activePath }: { activePath: string }) {
	return (
		<Box
			className="explorer-tree"
			sx={{ display: "flex", flexDirection: "column", gap: 0.25 }}
		>
			{SHELL_NAV_ITEMS.map((item) => {
				const active =
					item.href === "/"
						? activePath === "/"
						: activePath.startsWith(item.href);
				return (
					<Link
						key={item.href}
						href={item.href}
						className="public-shell-link"
					>
						<Box sx={navButtonSx(active)}>
							<Box
								component="span"
								sx={{ color: active ? "primary.main" : "text.disabled" }}
							>
								{active ? "▸" : ""}
							</Box>
							<Box component="span">{item.label}</Box>
						</Box>
					</Link>
				);
			})}
		</Box>
	);
}
