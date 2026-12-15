import type { Metadata } from "next";
import { connection } from "next/server";
import { Box, Typography } from "@mui/material";
import { getProjects } from "@/api/publicApi.server";
import { pageMetadata } from "@/seo/site";
import { PublicShell } from "@/components/public/PublicShell";
import { RevealList } from "@/components/public/RevealList";
import { LinkCard } from "@/components/pixel";
import { PixelChip } from "@/components/pixel";
import { monoFont, terminalLineSx } from "@/theme/sx";

export const metadata: Metadata = pageMetadata({
	title: "Projects",
	description: "HandyWote 的开源项目与代码仓库。",
	path: "/projects",
});

export default async function ProjectsPage() {
	await connection();
	const { config, projects, error } = await getProjects();
	return (
		<PublicShell activePath="/projects">
			<Typography sx={{ ...terminalLineSx, color: "text.secondary" }}>
				$ ls -la ./projects/
			</Typography>
			<Typography
				sx={{
					...terminalLineSx,
					color: error ? "error.main" : "success.main",
					mb: 1.5,
				}}
			>
				{error ? `error: ${error}` : `found ${projects.length} repositories`}
			</Typography>
			<Box sx={{ borderBottom: 1, borderColor: "divider", mb: 1.5 }} />
			{!error && projects.length === 0 && (
				<Typography color="text.secondary">
					{String(config.empty_text)}
				</Typography>
			)}
			<RevealList gap={0.75} direction="up" stagger={0.025} maxDelay={0.35}>
				{projects.map((project) => (
					<LinkCard
						key={project.id}
						href={project.url}
						title={project.name}
						external
					>
						<Typography
							color="text.secondary"
							sx={{
								my: 1,
								fontSize: "0.875rem",
								lineHeight: 1.6,
								display: "-webkit-box",
								WebkitLineClamp: 2,
								WebkitBoxOrient: "vertical",
								overflow: "hidden",
							}}
						>
							{project.description}
						</Typography>
						<Box
							sx={{
								display: "flex",
								gap: 1,
								flexWrap: "wrap",
								alignItems: "center",
							}}
						>
							{project.tags.map((tag) => (
								<PixelChip key={tag} label={tag} />
							))}
							<Typography
								component="time"
								sx={{
									ml: { sm: "auto" },
									width: { xs: "100%", sm: "auto" },
									whiteSpace: { xs: "normal", sm: "nowrap" },
									color: "text.secondary",
									fontFamily: monoFont,
									fontSize: "0.75rem",
								}}
							>
								★ {project.stars} · ⑂ {project.forks} · updated{" "}
								{project.updatedAt}
							</Typography>
						</Box>
					</LinkCard>
				))}
			</RevealList>
		</PublicShell>
	);
}
