import Link from "next/link";
import { Box, Typography } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { cardTitleSx, linkCardCoverSx, linkCardSx, metaTextSx } from "@/theme/sx";
import { PixelCard } from "./PixelCard";

export type LinkCardProps = {
	href: string;
	title: string;
	subtitle?: string;
	leading?: ReactNode;
	footer?: ReactNode;
	cover?: string;
	coverAlt?: string;
	className?: string;
	external?: boolean;
	children?: ReactNode;
};

export function LinkCard({
	href,
	title,
	subtitle,
	leading,
	footer,
	cover,
	coverAlt,
	className,
	external = false,
	children,
}: LinkCardProps) {
	const content = (
		<>
			<Box
				sx={{
					display: "flex",
					gap: 1,
					alignItems: "center",
					minWidth: 0,
				}}
			>
				{cover && (
					<Box
						component="img"
						src={cover}
						alt={coverAlt ?? title}
						loading="lazy"
						sx={linkCardCoverSx}
					/>
				)}
				{leading}
				<Typography component="h2" sx={cardTitleSx}>
					{title}
				</Typography>
				{external && <ExternalLink size={14} />}
			</Box>
			{subtitle && (
				<Typography sx={{ ...metaTextSx, mt: 0.75 }}>{subtitle}</Typography>
			)}
			{children}
			{footer}
		</>
	);
	const sx = linkCardSx as SxProps<Theme>;
	if (external) {
		return (
			<PixelCard
				component="a"
				href={href}
				target="_blank"
				rel="noreferrer"
				className={className}
				sx={sx}
			>
				{content}
			</PixelCard>
		);
	}
	return (
		<PixelCard component={Link} href={href} className={className} sx={sx}>
			{content}
		</PixelCard>
	);
}

export default LinkCard;
