import type { SxProps, Theme } from "@mui/material";
import { monoFont } from "@/theme/sx";
import { alpha } from "@mui/material/styles";
import { colors } from "@/theme/tokens";

export type ShellArticle = { id: number; title: string };

export const SHELL_NAV_ITEMS = [
	{ label: "about", command: "cd about/", href: "/" },
	{ label: "articles", command: "cd articles/", href: "/articles" },
	{ label: "projects", command: "cd projects/", href: "/projects" },
	{ label: "friends", command: "cd friends/", href: "/friends" },
] as const;

export const uniqueCommands = (commands: string[]): string[] =>
	Array.from(new Set(commands.filter(Boolean)));

export const navButtonSx = (
	active: boolean,
	{ fontSize = "0.8125rem" }: { fontSize?: string } = {},
): SxProps<Theme> => ({
	display: "grid",
	gridTemplateColumns: "12px minmax(0, 1fr)",
	alignItems: "center",
	gap: 0.5,
	width: "100%",
	border: 0,
	bgcolor: active ? alpha(colors.accent.blue, 0.14) : "transparent",
	color: active ? "text.primary" : "text.secondary",
	cursor: "pointer",
	fontFamily: monoFont,
	fontSize,
	textAlign: "left",
	px: 0.5,
	py: 0.4,
	"&:hover": {
		bgcolor: alpha(colors.accent.blue, 0.08),
		color: "primary.main",
	},
});
