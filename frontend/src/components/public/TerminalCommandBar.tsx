"use client";

import { Box } from "@mui/material";
import { useRouter } from "next/navigation";
import { useRef, useState, type KeyboardEvent } from "react";
import { authApi } from "@/api/authApi";
import { PixelPromptInput } from "@/components/pixel";
import { useSession } from "@/hooks/useSession";
import { flipNavigate } from "./shellTransition";
import {
	SHELL_NAV_ITEMS,
	uniqueCommands,
	type ShellArticle,
} from "./shellUtils";
import {
	authCompletionCandidates,
	authHelpLines,
	nearMissCommand,
	toHelpLine,
} from "./terminal/commands";
import {
	TerminalOutput,
	type TerminalOutputLine,
	type TerminalTone,
} from "./terminal/TerminalOutput";
import { monoFont } from "@/theme/sx";
import { alpha } from "@mui/material/styles";
import { colors } from "@/theme/tokens";

const stripTrailingSlash = (value: string) =>
	value.length > 1 && value.endsWith("/") ? value.slice(0, -1) : value;

const getHelpLines = (): string[] => {
	const lines = ["Available commands:"];
	const labelByHref = new Map([
		["/", "return welcome page"],
		["/articles", "open article list"],
		["/friends", "open friends wall"],
	]);
	for (const item of SHELL_NAV_ITEMS) {
		lines.push(toHelpLine(item.command, labelByHref.get(item.href) ?? item.label));
	}
	lines.push(
		toHelpLine("open latest", "open latest article"),
		toHelpLine("open <article>", "open article by id/title"),
		toHelpLine("open prev", "open previous article"),
		toHelpLine("open next", "open next article"),
		toHelpLine("exit", "leave current article buffer"),
		toHelpLine("clear", "clear terminal output"),
		toHelpLine("help", "show this help"),
		...authHelpLines(),
	);
	return lines;
};

const normalizeCommand = (value: string) => value.trim().replace(/\s+/g, " ");

const toCommandSlug = (value: string) =>
	value.trim().toLowerCase().replace(/\s+/g, "-");

function redirectTo(url: string): void {
	window.location.href = url;
}

export function TerminalCommandBar({
	cwd,
	commands,
	articles = [],
	currentArticleId,
}: {
	cwd: string;
	commands: string[];
	articles?: ShellArticle[];
	currentArticleId?: number;
}) {
	const router = useRouter();
	const session = useSession();
	const inputRef = useRef<HTMLInputElement | null>(null);
	const lineSeq = useRef(0);
	const [command, setCommand] = useState("");
	const [activeIndex, setActiveIndex] = useState(0);
	const [output, setOutput] = useState<TerminalOutputLine[]>([]);

	const promptUser =
		session.status === "authed" && session.user
			? session.user.username
			: "guest";

	const availableCommands = uniqueCommands([
		...commands,
		...articles.map((article) => `open ${article.title}`),
		...authCompletionCandidates(),
	]);
	const normalizedInput = command.trim().toLowerCase();
	const visibleCandidates = normalizedInput
		? availableCommands
				.filter((item) => item.toLowerCase().includes(normalizedInput))
				.slice(0, 8)
		: [];

	const makeLine = (text: string, tone: TerminalTone = "info"): TerminalOutputLine => {
		lineSeq.current += 1;
		return { id: `line-${lineSeq.current}`, text, tone };
	};

	const print = (text: string, tone: TerminalTone = "info") =>
		setOutput((lines) => [...lines, makeLine(text, tone)]);

	const executeCommand = (rawCommand: string) => {
		const nextCommand = normalizeCommand(rawCommand);
		if (!nextCommand) return;

		setCommand("");
		setActiveIndex(0);

		const commandKey = nextCommand.toLowerCase();

		if (commandKey === "login" || commandKey === "login github") {
			if (session.status === "authed" && session.user) {
				print(`already logged in as ${session.user.username}, use logout first`);
				return;
			}
			print("opening GitHub authorization…");
			redirectTo(
				authApi.buildGithubAuthorizeUrl(
					`${window.location.pathname}${window.location.search}`,
				),
			);
			return;
		}

		if (commandKey === "logout") {
			if (session.status === "authed") {
				session.logout();
				print("logged out");
			} else {
				print("not logged in");
			}
			return;
		}

		if (commandKey === "whoami") {
			if (session.status === "authed" && session.user) {
				print(
					`${session.user.username} (${session.user.role === "admin" ? "admin" : "github"})`,
				);
			} else {
				print("not logged in");
			}
			return;
		}

		if (nextCommand === "cd projects/" || nextCommand === "cd projects") {
			flipNavigate(router, "/projects");
			return;
		}

		const navMatch = SHELL_NAV_ITEMS.find(
			(item) =>
				stripTrailingSlash(nextCommand.toLowerCase()) ===
				stripTrailingSlash(item.command),
		);
		if (navMatch) {
			flipNavigate(router, navMatch.href);
			return;
		}

		if (nextCommand === "home" || nextCommand === "about") {
			flipNavigate(router, "/");
			return;
		}

		if (nextCommand === "exit" || nextCommand === "back") {
			flipNavigate(router, "/articles");
			return;
		}

		if (nextCommand === "open latest") {
			const latest = articles[0];
			flipNavigate(router, latest ? `/articles/${latest.id}` : "/articles");
			return;
		}

		if (nextCommand === "open prev" || nextCommand === "open next") {
			const index = articles.findIndex(
				(article) => article.id === currentArticleId,
			);
			if (index !== -1) {
				const neighbor =
					articles[nextCommand === "open prev" ? index - 1 : index + 1];
				if (neighbor) {
					flipNavigate(router, `/articles/${neighbor.id}`);
					return;
				}
			}
			print(
				nextCommand === "open prev" ? "no previous article" : "no next article",
			);
			return;
		}

		if (
			nextCommand.startsWith("open ") &&
			nextCommand !== "open latest" &&
			nextCommand !== "open prev" &&
			nextCommand !== "open next"
		) {
			const target = nextCommand.replace(/^open\s+/, "").trim();
			if (/^\d+$/.test(target)) {
				flipNavigate(router, `/articles/${target}`);
				return;
			}
			const matchedArticle = articles.find(
				(article) =>
					article.title === target ||
					toCommandSlug(article.title) === toCommandSlug(target),
			);
			if (matchedArticle) {
				flipNavigate(router, `/articles/${matchedArticle.id}`);
				return;
			}
		}

		if (nextCommand === "clear") {
			setOutput([]);
			return;
		}

		if (nextCommand === "help") {
			setOutput(getHelpLines().map((line) => makeLine(line)));
			return;
		}

		print(`command not found: ${nextCommand}`, "error");
		const hint = nearMissCommand(nextCommand);
		if (hint) print(`hint: ${hint}`);
	};

	const completeCommand = () => {
		if (visibleCandidates.length === 0) return;
		const active = visibleCandidates[activeIndex] || visibleCandidates[0];
		setCommand(active);
	};

	const submitCurrentPrompt = () => {
		const active = visibleCandidates[activeIndex];
		executeCommand(active || command);
	};

	const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
		if (event.key === "Tab") {
			event.preventDefault();
			completeCommand();
			return;
		}

		if (event.key === "ArrowDown" && visibleCandidates.length > 0) {
			event.preventDefault();
			setActiveIndex((index) => (index + 1) % visibleCandidates.length);
			return;
		}

		if (event.key === "ArrowUp" && visibleCandidates.length > 0) {
			event.preventDefault();
			setActiveIndex(
				(index) =>
					(index - 1 + visibleCandidates.length) % visibleCandidates.length,
			);
		}
	};

	const onValueChange = (value: string) => {
		setCommand(value);
		setActiveIndex(0);
	};

	return (
		<Box
			sx={{
				borderTop: 1,
				borderColor: "divider",
				bgcolor: "background.paper",
				px: 1.5,
				py: 1,
				flexShrink: 0,
			}}
		>
			<TerminalOutput lines={output} />

			{visibleCandidates.length > 0 && (
				<Box
					role="listbox"
					aria-label="Command suggestions"
					sx={{
						mb: 0.75,
						maxHeight: { xs: "28dvh", sm: "36vh" },
						overflow: "auto",
						fontFamily: monoFont,
						fontSize: "0.75rem",
						lineHeight: 1.45,
						color: "text.secondary",
					}}
				>
					{visibleCandidates.map((candidate, index) => (
						<Box
							component="div"
							role="option"
							aria-selected={index === activeIndex}
							key={candidate}
							onMouseDown={(event) => {
								event.preventDefault();
								executeCommand(candidate);
							}}
							sx={{
								display: "grid",
								gridTemplateColumns: "16px minmax(0, 1fr)",
								cursor: "default",
								color:
									index === activeIndex ? "text.primary" : "text.secondary",
								bgcolor:
									index === activeIndex
										? alpha(colors.accent.blue, 0.12)
										: "transparent",
								px: 0.25,
							}}
						>
							<Box
								component="span"
								sx={{
									color:
										index === activeIndex ? "primary.main" : "text.disabled",
								}}
							>
								{index === activeIndex ? "▸" : ""}
							</Box>
							<Box component="span">{candidate}</Box>
						</Box>
					))}
				</Box>
			)}

			<PixelPromptInput
				prompt={`${promptUser}@${cwd} $`}
				value={command}
				onChange={onValueChange}
				onSubmit={submitCurrentPrompt}
				onKeyDown={onKeyDown}
				inputRef={inputRef}
				ariaLabel="Terminal command"
				autoFocusPolicy="fine-pointer"
			/>
		</Box>
	);
}
