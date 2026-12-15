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

export const linkCardCoverSx = {
	width: 96,
	aspectRatio: "16 / 10",
	objectFit: "cover",
	border: 1,
	borderStyle: "dashed",
	borderColor: "divider",
	flexShrink: 0,
} satisfies SxProps<Theme>;

export const articleCoverSx = {
	width: "100%",
	aspectRatio: "21 / 9",
	objectFit: "cover",
	border: 1,
	borderStyle: "dashed",
	borderColor: "divider",
	mb: 2,
} satisfies SxProps<Theme>;

export const articleCardDateSx = {
	color: "text.disabled",
	fontFamily: monoFont,
	fontSize: "0.875rem",
	minWidth: 60,
} satisfies SxProps<Theme>;

export const articleCardMetaSx = {
	mt: 0.5,
	pl: "calc(60px + 8px + 24px)",
	color: "text.disabled",
	fontFamily: monoFont,
	fontSize: "0.75rem",
} satisfies SxProps<Theme>;

export const articleCardCoverMetaSx = {
	...metaTextSx,
	mt: 0.75,
	color: "text.disabled",
} satisfies SxProps<Theme>;

export const terminalLineSx = {
	fontFamily: monoFont,
	fontSize: "0.8125rem",
	lineHeight: 1.5,
} satisfies SxProps<Theme>;
