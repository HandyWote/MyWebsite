import type { SxProps, Theme } from "@mui/material/styles";
import { animations, typography } from "./tokens";

export const monoFont = typography.fontFamily.mono;

export const linkCardSx = {
	display: "block",
	color: "inherit",
	textDecoration: "none",
	transition: `all ${animations.fast}`,
	"&:hover": { borderColor: "primary.main" },
} satisfies SxProps<Theme>;

export const cardTitleSx = {
	fontFamily: monoFont,
	fontWeight: 600,
	fontSize: { xs: "1rem", sm: "1.125rem" },
	overflow: "hidden",
	textOverflow: "ellipsis",
	whiteSpace: "nowrap",
} satisfies SxProps<Theme>;

export const metaTextSx = {
	color: "text.secondary",
	fontFamily: monoFont,
	fontSize: "0.75rem",
	overflow: "hidden",
	textOverflow: "ellipsis",
	whiteSpace: "nowrap",
} satisfies SxProps<Theme>;

export const terminalLineSx = {
	fontFamily: monoFont,
	fontSize: "0.8125rem",
	lineHeight: 1.5,
} satisfies SxProps<Theme>;
