import type { Metadata } from "next";
import { connection } from "next/server";
import { Box, Typography } from "@mui/material";
import { getFriends } from "@/api/publicApi.server";
import { pageMetadata } from "@/seo/site";
import { PublicShell } from "@/components/public/PublicShell";
import { RevealList } from "@/components/public/RevealList";
import { FriendsFooter } from "@/components/public/FriendsFooter";
import { LinkCard, PixelAvatar } from "@/components/pixel";
import { monoFont, terminalLineSx } from "@/theme/sx";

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

const asciiSx = {
	m: 0,
	color: "text.disabled",
	fontFamily: monoFont,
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
			<Typography sx={{ ...terminalLineSx, color: "text.secondary" }}>
				$ ls -la ./friends/
			</Typography>
			<Typography
				sx={{
					...terminalLineSx,
					color: error ? "error.main" : "success.main",
					mb: 1.5,
				}}
			>
				{error ? `error: ${error}` : `found ${friends.length} friends`}
			</Typography>
			<Box sx={{ borderBottom: 1, borderColor: "divider", mb: 1.5 }} />
			{!error && friends.length === 0 && (
				<Box sx={{ mb: 2 }}>
					<Box component="pre" sx={asciiSx}>
						{FRIENDS_ASCII}
					</Box>
					<Typography
						sx={{
							mt: 1,
							color: "text.secondary",
							fontFamily: monoFont,
							fontSize: "0.8125rem",
						}}
					>
						no friends yet. login to join the list.
					</Typography>
				</Box>
			)}
			<RevealList gap={0.75} direction="up" stagger={0.025} maxDelay={0.35}>
				{friends.map((friend) => (
					<LinkCard
						key={friend.link}
						href={friend.link}
						title={friend.display_name}
						subtitle={friend.link}
						leading={
							<PixelAvatar src={friend.avatar_url} alt="" size="small" />
						}
						external
					/>
				))}
			</RevealList>
			<FriendsFooter />
		</PublicShell>
	);
}
