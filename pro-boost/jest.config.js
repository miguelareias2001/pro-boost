/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
	preset: "ts-jest",
	testEnvironment: "node",
	moduleNameMapper: {
		"^@/(.*)$": "<rootDir>/$1",
	},
	// jose, stripe, and other ESM-only deps must be transformed
	// pnpm nests deps under .pnpm/pkg@version/node_modules/, so match both layouts
	transformIgnorePatterns: [
		"node_modules/(?!(\\.pnpm/.*node_modules/(jose|stripe)|jose|stripe)/)",
	],
	transform: {
		"^.+\\.tsx?$": [
			"ts-jest",
			{
				tsconfig: {
					target: "ES6",
					module: "commonjs",
					moduleResolution: "node",
					esModuleInterop: true,
					strict: true,
					skipLibCheck: true,
					noEmit: true,
					lib: ["esnext"],
					paths: {
						"@/*": ["./*"],
					},
				},
			},
		],
		// Handle ESM-only node_modules (jose, stripe)
		"^.+\\.jsx?$": [
			"ts-jest",
			{
				tsconfig: {
					target: "ES6",
					module: "commonjs",
					moduleResolution: "node",
					esModuleInterop: true,
					strict: false,
					skipLibCheck: true,
					noEmit: true,
					allowJs: true,
					lib: ["esnext"],
				},
			},
		],
	},
}
