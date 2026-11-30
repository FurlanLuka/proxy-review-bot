import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { z } from 'zod';

const TOOL_PATH_SCHEMA = z.string().min(1).nullable().default(null);

const BRANCH_NAME_SCHEMA = z.string().trim().min(1);

const BRANCH_PAIR_SCHEMA = z
	.object({ head: BRANCH_NAME_SCHEMA, base: BRANCH_NAME_SCHEMA })
	.strict();

const CLAUDE_MODEL_SCHEMA = z
	.string()
	.trim()
	.max(100)
	.regex(/^[A-Za-z0-9][A-Za-z0-9._:[\]-]*$/)
	.nullable()
	.default(null);

const DEFAULT_MANUAL_START_BRANCHES = [
	{ head: 'develop', base: 'master' },
	{ head: 'develop', base: 'main' },
];

export const SETTINGS_SCHEMA = z
	.object({
		reviewMode: z.enum(['manual', 'auto']).default('manual'),
		postReviews: z.enum(['ask', 'auto']).optional(),
		autoApprove: z.enum(['off', 'on', 'small']).default('off'),
		smallPullRequestLineLimit: z.number().int().min(1).max(100_000).default(200),
		maxRounds: z.number().int().min(1).max(20).default(5),
		maxParallelReviews: z.number().int().min(1).max(10).default(3),
		reviewInstructions: z.string().trim().max(4000).default(''),
		pollIntervalSeconds: z.number().int().min(15).max(3600).default(60),
		answerQuestions: z.boolean().default(true),
		/** Off: drafts wait for a Review click until they're ready for review */
		reviewDrafts: z.boolean().default(false),
		autoUpdate: z.boolean().default(true),
		watch: z.array(z.string().min(1)).default([]),
		skip: z.array(z.string().min(1)).default([]),
		manualStartBranches: z.array(BRANCH_PAIR_SCHEMA).default(DEFAULT_MANUAL_START_BRANCHES),
		claudeModel: CLAUDE_MODEL_SCHEMA,
		toolPaths: z
			.object({ claude: TOOL_PATH_SCHEMA, gh: TOOL_PATH_SCHEMA, git: TOOL_PATH_SCHEMA })
			.default({}),
	})
	.strict()
	.transform((settings) => ({
		...settings,
		postReviews:
			settings.postReviews ??
			(settings.reviewMode === 'auto' ? ('auto' as const) : ('ask' as const)),
	}));

export type Settings = z.infer<typeof SETTINGS_SCHEMA>;

export const DEFAULT_SETTINGS: Settings = SETTINGS_SCHEMA.parse({});

export interface SettingsStore {
	get(): Settings;
	replace(candidate: unknown): Settings | null;
}

export const createSettingsStore = (filePath: string): SettingsStore => {
	const readFromDisk = (): Settings => {
		if (!existsSync(filePath)) {
			return DEFAULT_SETTINGS;
		}

		const parsed = SETTINGS_SCHEMA.safeParse(JSON.parse(readFileSync(filePath, 'utf8')));

		return parsed.success ? parsed.data : DEFAULT_SETTINGS;
	};

	const state = { current: readFromDisk() };

	return {
		get: () => state.current,
		replace: (candidate) => {
			const parsed = SETTINGS_SCHEMA.safeParse(candidate);

			if (!parsed.success) {
				return null;
			}

			mkdirSync(dirname(filePath), { recursive: true });
			writeFileSync(`${filePath}.tmp`, JSON.stringify(parsed.data, null, '\t'));
			renameSync(`${filePath}.tmp`, filePath);
			state.current = parsed.data;

			return parsed.data;
		},
	};
};
