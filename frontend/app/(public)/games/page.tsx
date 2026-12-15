import type { Metadata } from "next";
import { connection } from "next/server";
import { Box, Typography } from "@mui/material";
import { GAME_REGISTRY } from "@/games/registry";
import { pageMetadata } from "@/seo/site";
import { PublicShell } from "@/components/public/PublicShell";
import { RevealList } from "@/components/public/RevealList";
import { LinkCard } from "@/components/pixel";
import { terminalLineSx } from "@/theme/sx";

export const metadata: Metadata = pageMetadata({
	title: "Games",
	description: "HandyWote 的纸面小游戏大厅：在桌面 3D 纸面上游玩的交互小游戏。",
	path: "/games",
});

export default async function GamesPage() {
	await connection();
	const games = GAME_REGISTRY;
	return (
		<PublicShell activePath="/games">
			<Typography sx={{ ...terminalLineSx, color: "text.secondary" }}>
				$ ls ./games/
			</Typography>
			<Typography
				sx={{
					...terminalLineSx,
					color: games.length > 0 ? "success.main" : "warning.main",
					mb: 1.5,
				}}
			>
				found {games.length} game{games.length === 1 ? "" : "s"}
			</Typography>
			<Box sx={{ borderBottom: 1, borderColor: "divider", mb: 1.5 }} />
			{games.length === 0 ? (
				<Box data-games-empty>
					<Typography color="text.secondary">
						还没有游戏入驻，纸堆空空如也——稍后再来看看吧。
					</Typography>
				</Box>
			) : (
				<RevealList gap={0.75} direction="up" stagger={0.025} maxDelay={0.35}>
					{games.map((game) => (
						<Box key={game.id} data-game-card={game.id}>
							<LinkCard
								href={`/games/${game.id}`}
								title={game.name}
								leading={
									<Box
										component="img"
										src={game.preview}
										alt={`${game.name} preview`}
										sx={{
											width: { xs: 96, sm: 128 },
											aspectRatio: "16 / 10",
											objectFit: "cover",
											flexShrink: 0,
											border: 1,
											borderColor: "divider",
											bgcolor: "background.default",
										}}
									/>
								}
							>
								<Typography
									color="text.secondary"
									sx={{
										mt: 0.75,
										fontSize: "0.875rem",
										lineHeight: 1.6,
										display: "-webkit-box",
										WebkitLineClamp: 2,
										WebkitBoxOrient: "vertical",
										overflow: "hidden",
									}}
								>
									{game.description}
								</Typography>
							</LinkCard>
						</Box>
					))}
				</RevealList>
			)}
		</PublicShell>
	);
}
