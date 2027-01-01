import { z } from 'zod';

const optional = z
  .string()
  .trim()
  .transform((value) => (value === '' ? undefined : value))
  .optional();

const schema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /** Signs session cookies. Generate with `openssl rand -base64 32`. */
    BETTER_AUTH_SECRET: z.string().min(32, 'must be at least 32 characters'),
    /**
     * The app's public address, e.g. `http://localhost:3000`. Links in emails point here. Optional
     * on Vercel, which tells each deployment its own address (see `appUrl` below).
     */
    BETTER_AUTH_URL: optional.pipe(z.url().optional()),
    // Set by Vercel on every deployment ("system environment variables"). Hostnames, no scheme.
    VERCEL_ENV: z.enum(['production', 'preview', 'development']).optional(),
    VERCEL_URL: optional,
    VERCEL_BRANCH_URL: optional,
    VERCEL_PROJECT_PRODUCTION_URL: optional,
    /** The commit this deployment was built from; shown as the app version. */
    VERCEL_GIT_COMMIT_SHA: optional,
    GOOGLE_CLIENT_ID: optional,
    GOOGLE_CLIENT_SECRET: optional,
    RESEND_API_KEY: optional,
    EMAIL_FROM: z.string().default('Kickoff Club <onboarding@resend.dev>'),
    /**
     * Who runs this copy of the app: the name and contact address in the privacy policy and the
     * terms. Without them, the app shows neither page's text (see `app/_legal/owner.ts`).
     */
    LEGAL_OWNER_NAME: optional,
    LEGAL_CONTACT_EMAIL: optional.pipe(z.email().optional()),
    /**
     * Shared with the scheduled GitHub workflows that call `/api/jobs/*`. Without it those
     * endpoints answer 404. Generate with `openssl rand -base64 32`.
     */
    JOBS_SECRET: optional.pipe(z.string().min(32, 'must be at least 32 characters').optional()),
    /**
     * The hourly reminders timer's own secret (`infra/reminders-timer`). It opens only
     * `/api/jobs/reminders`. Generate it the same way as `JOBS_SECRET`, with a different value.
     */
    REMINDERS_SECRET: optional.pipe(
      z.string().min(32, 'must be at least 32 characters').optional(),
    ),
    /**
     * football-data.org key. With it, opening a pool page while a match is on brings the scores
     * up to date, at most once a minute (see `lib/live`). Without it, only the scheduled GitHub
     * workflow updates scores. The same key the workflow uses.
     */
    FOOTBALL_DATA_API_KEY: optional,
    /**
     * Big Balls Sports Data key. With it and `FOOTBALL_DATA_API_KEY`, live matches and their
     * scores come from Big Balls, which is a few minutes faster, and football-data.org stays the backup (#603).
     */
    BIGBALLS_API_KEY: optional,
    /**
     * Claude API key for reading league screenshots (#46). Without it, history import is hidden.
     * Use a key from a Claude Console workspace with its own spend limit.
     */
    ANTHROPIC_API_KEY: optional,
    /** The most all pools together may spend on reading screenshots in a month, in US cents. */
    IMPORT_MONTHLY_BUDGET_CENTS: optional
      .pipe(z.string().regex(/^\d+$/, 'must be a whole number of cents').default('400'))
      .transform(Number),
  })
  .superRefine((env, ctx) => {
    // Google is optional (the button hides without it), but half a configuration is a mistake.
    if (Boolean(env.GOOGLE_CLIENT_ID) !== Boolean(env.GOOGLE_CLIENT_SECRET)) {
      ctx.addIssue({
        code: 'custom',
        path: ['GOOGLE_CLIENT_SECRET'],
        message: 'set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or neither',
      });
    }
    if (Boolean(env.LEGAL_OWNER_NAME) !== Boolean(env.LEGAL_CONTACT_EMAIL)) {
      ctx.addIssue({
        code: 'custom',
        path: ['LEGAL_CONTACT_EMAIL'],
        message: 'set both LEGAL_OWNER_NAME and LEGAL_CONTACT_EMAIL, or neither',
      });
    }
    // In development, emails print to the terminal. Production must really send them.
    if (env.NODE_ENV === 'production' && !env.RESEND_API_KEY) {
      ctx.addIssue({ code: 'custom', path: ['RESEND_API_KEY'], message: 'required in production' });
    }
    if (!env.BETTER_AUTH_URL && !vercelAppHost(env)) {
      ctx.addIssue({
        code: 'custom',
        path: ['BETTER_AUTH_URL'],
        message: 'required unless running on Vercel',
      });
    }
  })
  .transform((env) => {
    const host = vercelAppHost(env);
    const appUrl = env.BETTER_AUTH_URL ?? `https://${host ?? ''}`;
    // Every address this deployment answers on. A preview has two (its own and its branch's), and
    // sign-in must work from both; everything else is refused by the CSRF origin check.
    const origins = [env.VERCEL_URL, env.VERCEL_BRANCH_URL, host]
      .filter((name) => name !== undefined)
      .map((name) => `https://${name}`);
    return { ...env, appUrl, trustedOrigins: [...new Set([new URL(appUrl).origin, ...origins])] };
  });

/** The stable address of a Vercel deployment: the production domain, or the branch's preview. */
function vercelAppHost(env: {
  VERCEL_ENV?: string | undefined;
  VERCEL_URL?: string | undefined;
  VERCEL_BRANCH_URL?: string | undefined;
  VERCEL_PROJECT_PRODUCTION_URL?: string | undefined;
}): string | undefined {
  if (env.VERCEL_ENV === 'production') return env.VERCEL_PROJECT_PRODUCTION_URL;
  if (env.VERCEL_ENV === 'preview') return env.VERCEL_BRANCH_URL ?? env.VERCEL_URL;
  return undefined;
}

export type Env = z.infer<typeof schema>;

/**
 * Validates the server's environment variables. Fails with every problem listed at once, and
 * never prints the values, which are secrets.
 */
export const parseEnv = (source: Record<string, string | undefined>): Env => {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
};

let cached: Env | undefined;

/** The validated environment, read once per server process. */
export const env = (): Env => (cached ??= parseEnv(process.env));
