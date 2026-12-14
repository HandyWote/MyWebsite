import type { Metadata } from "next";
import { connection } from "next/server";
import { ExternalLink } from "lucide-react";
import { Box, Typography } from "@mui/material";
import { getFriends } from "@/api/publicApi.server";
import { pageMetadata } from "@/seo/site";
import { PublicShell } from "@/components/public/PublicShell";
import { RevealList } from "@/components/public/RevealList";
import { PixelAvatar, PixelCard } from "@/components/pixel";

export const metadata: Metadata = pageMetadata({
	title: "Friends",
	description: "通过 GitHub 登录收录的友链。",
	path: "/friends",
});

const FRIENDS_ASCII = [
	"  __      _                _",
	" / _|_ __(_) ___ _ __   __| |___",
	"| |_| '__| |/ _ \\ '_ \\ / _` / __|",
	"|  _| |  | |  __/ | | | (_| \\__ \\",
	"|_| |_|  |_|\\___|_| |_|\\__,_|___/",
].join("\n");

const FRIENDS_FOOTER_ASCII = [
	"             _        __   _ _    _",
	" ___ _ _  __| |  ___ / _| | (_)__| |_",
	"/ -_) ' \\/ _` | / _ \\  _| | | (_-<  _|",
	"\\___|_||_\\__,_| \\___/_|   |_|_/__/\\__|",
].join("\n");

const asciiSx = {
	m: 0,
	color: "text.disabled",
	fontFamily: "JetBrains Mono, monospace",
	fontSize: { xs: "0.5rem", sm: "0.75rem" },
	lineHeight: 1.15,
	whiteSpace: "pre",
	overflowX: "auto",
} as const;

export default async function FriendsPage() {
	await connection();
	const { friends, error } = await getFriends();
	return (
		<PublicShell activePath="/friends">
			<Typography
				sx={{
					color: "text.secondary",
					fontFamily: "JetBrains Mono, monospace",
					fontSize: "0.8125rem",
					lineHeight: 1.5,
				}}
			>
				$ ls -la ./friends/
			</Typography>
			<Typography
				sx={{
					color: error ? "error.main" : "success.main",
					fontFamily: "JetBrains Mono, monospace",
					fontSize: "0.8125rem",
					lineHeight: 1.5,
					mb: 1.5,
				}}
			>
				{error ? `error: ${error}` : `found ${friends.length} friends`}
			</Typography>
			<Box sx={{ borderBottom: 1, borderColor: "#21262d", mb: 1.5 }} />
			{!error && friends.length === 0 && (
				<Box sx={{ mb: 2 }}>
					<Box component="pre" sx={asciiSx}>
						{FRIENDS_ASCII}
					</Box>
					<Typography
						sx={{
							mt: 1,
							color: "text.secondary",
							fontFamily: "JetBrains Mono, monospace",
							fontSize: "0.8125rem",
						}}
					>
						no friends yet. login to join the list.
					</Typography>
				</Box>
			)}
			<RevealList gap={0.75} direction="up" stagger={0.025} maxDelay={0.35}>
				{friends.map((friend) => (
					<PixelCard
						key={friend.link}
						component="a"
						href={friend.link}
						target="_blank"
						rel="noreferrer"
						sx={{
							display: "block",
							color: "inherit",
							textDecoration: "none",
							transition: "all 0.15s ease",
							"&:hover": { borderColor: "primary.main" },
						}}
					>
						<Box
							sx={{
								display: "flex",
								gap: 1,
								alignItems: "center",
								minWidth: 0,
							}}
						>
							<PixelAvatar src={friend.avatar_url} alt="" />
							<Typography
								component="h2"
								sx={{
									fontFamily: "JetBrains Mono, monospace",
									fontWeight: 600,
									fontSize: { xs: "1rem", sm: "1.125rem" },
									overflow: "hidden",
									textOverflow: "ellipsis",
									whiteSpace: "nowrap",
								}}
							>
								{friend.display_name}
							</Typography>
							<ExternalLink size={14} />
						</Box>
						<Typography
							sx={{
								mt: 0.75,
								color: "text.secondary",
								fontFamily: "JetBrains Mono, monospace",
								fontSize: "0.75rem",
								overflow: "hidden",
								textOverflow: "ellipsis",
								whiteSpace: "nowrap",
							}}
						>
							{friend.link}
						</Typography>
					</PixelCard>
				))}
			</RevealList>
			<Box sx={{ mt: 2 }}>
				<Box component="pre" sx={asciiSx}>
					{FRIENDS_FOOTER_ASCII}
				</Box>
				<Typography
					sx={{
						mt: 0.5,
						color: "text.disabled",
						fontFamily: "JetBrains Mono, monospace",
						fontSize: "0.75rem",
					}}
				>
					login with github to get listed.
				</Typography>
			</Box>
		</PublicShell>
	);
}
