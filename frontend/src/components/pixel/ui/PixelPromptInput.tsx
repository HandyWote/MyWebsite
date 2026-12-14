"use client";

import { Box } from "@mui/material";
import {
	useEffect,
	useId,
	useRef,
	useState,
	type KeyboardEvent,
	type ReactNode,
	type RefObject,
} from "react";
import { shouldAutoFocus, focusWithoutStealing } from "@/utils/focus";
import { typography } from "../tokens";

export type PixelPromptAutoFocusPolicy = "never" | "fine-pointer";

export interface PixelPromptInputProps {
	prompt: ReactNode;
	value: string;
	onChange: (value: string) => void;
	onSubmit?: () => void;
	onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
	disabled?: boolean;
	busy?: boolean;
	inputRef?: RefObject<HTMLInputElement | null>;
	ariaLabel?: string;
	autoFocusPolicy?: PixelPromptAutoFocusPolicy;
	id?: string;
}

export function PixelPromptInput({
	prompt,
	value,
	onChange,
	onSubmit,
	onKeyDown,
	disabled = false,
	busy = false,
	inputRef,
	ariaLabel = "Prompt input",
	autoFocusPolicy = "never",
	id,
}: PixelPromptInputProps) {
	const generatedId = useId();
	const innerRef = useRef<HTMLInputElement | null>(null);
	const resolvedRef = inputRef ?? innerRef;
	const [focused, setFocused] = useState(false);

	const inputId = id ?? `pixel-prompt-${generatedId}`;
	const inactive = disabled || busy;

	useEffect(() => {
		if (autoFocusPolicy !== "fine-pointer") return;
		if (!shouldAutoFocus()) return;
		focusWithoutStealing(resolvedRef.current);
	}, [autoFocusPolicy, resolvedRef]);

	return (
		<Box
			sx={{
				display: "flex",
				alignItems: "center",
				gap: 1,
				minWidth: 0,
				opacity: inactive ? 0.6 : 1,
			}}
		>
			<Box
				component="label"
				htmlFor={inputId}
				sx={{
					color: "primary.main",
					fontFamily: typography.fontFamily.mono,
					fontSize: "0.8125rem",
					whiteSpace: "nowrap",
					cursor: inactive ? "default" : "text",
				}}
			>
				{prompt}
			</Box>
			<Box
				sx={{
					position: "relative",
					flex: 1,
					minWidth: 0,
					display: "flex",
					alignItems: "center",
					fontFamily: typography.fontFamily.mono,
					fontSize: "0.8125rem",
				}}
			>
				<Box
					component="span"
					aria-hidden="true"
					sx={{ color: "text.primary", whiteSpace: "pre" }}
				>
					{value}
					<Box
						component="span"
						className={focused ? "cursor-blink" : undefined}
						sx={{
							display: "inline-block",
							width: "0.55em",
							height: "1.2em",
							bgcolor: "primary.main",
							ml: "0.15em",
							flexShrink: 0,
						}}
					/>
				</Box>
				<Box
					component="input"
					id={inputId}
					ref={resolvedRef}
					value={value}
					onChange={(event) => onChange(event.target.value)}
					onKeyDown={(event) => {
						onKeyDown?.(event);
						if (event.defaultPrevented) return;
						if (event.key !== "Enter") return;
						if (event.nativeEvent.isComposing) return;
						event.preventDefault();
						onSubmit?.();
					}}
					onFocus={() => setFocused(true)}
					onBlur={() => setFocused(false)}
					disabled={disabled}
					readOnly={busy}
					aria-label={ariaLabel}
					autoComplete="off"
					spellCheck={false}
					sx={{
						position: "absolute",
						inset: 0,
						width: "100%",
						border: 0,
						outline: "none",
						bgcolor: "transparent",
						color: "transparent",
						caretColor: "transparent",
						fontFamily: typography.fontFamily.mono,
						fontSize: "0.8125rem",
						cursor: inactive ? "default" : "text",
					}}
				/>
			</Box>
		</Box>
	);
}

export default PixelPromptInput;
