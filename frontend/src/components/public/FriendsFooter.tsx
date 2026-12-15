"use client";

import { Box, Typography } from "@mui/material";
import { useSession } from "@/hooks/useSession";
import { monoFont } from "@/theme/sx";

const FRIENDS_FOOTER_ASCII = [
	"             _        __   _ _    _",
	" ___ _ _  __| |  ___ / _| | (_)__| |_",
	"/ -_) ' \\/ _` | / _ \\  _| | | (_-<  _|",
	"\\___|_||_\\__,_| \\___/_|   |_|_/__/\\__|",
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

export function FriendsFooter() {
	const { status } = useSession();

	return (
		<Box sx={{ mt: 2 }}>
			<Box component="pre" sx={asciiSx}>
				{FRIENDS_FOOTER_ASCII}
			</Box>
			<Typography
				sx={{
					mt: 0.5,
					color: "text.disabled",
					fontFamily: monoFont,
					fontSize: "0.75rem",
				}}
			>
				{status === "authed"
					? "you are listed."
					: "login with github to get listed."}
			</Typography>
		</Box>
	);
}

export default FriendsFooter;
