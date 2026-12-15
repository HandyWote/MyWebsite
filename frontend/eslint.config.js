import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";

export default [
	{
		ignores: [".next/**", "coverage/**", "dist/**", "node_modules/**"],
	},
	js.configs.recommended,
	...tseslint.configs.recommended,
	{
		files: ["**/*.{js,mjs,jsx,ts,tsx}"],
		languageOptions: {
			ecmaVersion: "latest",
			globals: {
				...globals.browser,
				...globals.node,
			},
			parserOptions: {
				ecmaFeatures: { jsx: true },
				sourceType: "module",
			},
		},
		plugins: {
			"react-hooks": reactHooks,
		},
		rules: {
			...reactHooks.configs.recommended.rules,
			"@typescript-eslint/no-explicit-any": "off",
			"@typescript-eslint/no-unused-vars": [
				"error",
				{ varsIgnorePattern: "^[A-Z_]", argsIgnorePattern: "^_" },
			],
			"no-unused-vars": "off",
		},
	},
	{
		files: ["**/*.{test,spec}.{js,jsx,ts,tsx}"],
		languageOptions: {
			globals: {
				...globals.vitest,
				global: "readonly",
			},
		},
	},
	{
		files: ["**/*.{js,mjs,jsx,ts,tsx}"],
		ignores: [
			"eslint.config.js",
			"src/theme/tokens.ts",
			"src/theme/sx.ts",
			"src/components/public/MermaidDiagram.tsx",
			"**/*.{test,spec}.{js,jsx,ts,tsx}",
		],
		rules: {
			"no-restricted-syntax": [
				"error",
				{
					selector: "Literal[value=/JetBrains Mono/]",
					message: "mono 字体字面量请改用 monoFont(from '@/theme/sx')",
				},
			],
		},
	},
	{
		files: [
			"app/(public)/**/*.{js,jsx,ts,tsx}",
			"src/components/public/**/*.{js,jsx,ts,tsx}",
		],
		ignores: [
			"src/components/public/MermaidDiagram.tsx",
			"src/components/public/articleContentTheme.ts",
			"**/*.{test,spec}.{js,jsx,ts,tsx}",
		],
		rules: {
			"no-restricted-syntax": [
				"error",
				{
					selector: "Literal[value=/JetBrains Mono/]",
					message: "mono 字体字面量请改用 monoFont(from '@/theme/sx')",
				},
				{
					selector: "Literal[value=/^#[0-9a-fA-F]{3,8}$/]",
					message: "颜色字面量请改用 theme tokens",
				},
				{
					selector: "Literal[value=/^rgba?\\(/]",
					message: "颜色字面量请改用 theme tokens",
				},
			],
		},
	},
];
