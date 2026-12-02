import { z } from 'zod';

const DEV_JWT_SECRET = 'dev-only-change-me-jwt-secret-000000';

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    HOST: z.string().default('0.0.0.0'),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    // Set to true when running behind a reverse proxy (nginx), so client IPs are read from X-Forwarded-For
    TRUST_PROXY: z.stringbool().default(false),

    // PostgreSQL with PostGIS. The default matches docker-compose for local development.
    DATABASE_URL: z
      .string()
      .startsWith('postgres')
      .default('postgres://poolride:poolride@localhost:5432/poolride'),

    // Authentication
    JWT_SECRET: z.string().min(32).default(DEV_JWT_SECRET),
    JWT_ACCESS_TTL_MINUTES: z.coerce.number().int().min(1).max(60).default(15),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
    AUTH_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(20),
    // Where the web app lives. Used to build password reset links.
    PUBLIC_WEB_URL: z.string().url().default('http://localhost:5173'),

    // Email. "console" logs messages in development. "smtp" sends them through a server such as Mailpit.
    MAIL_TRANSPORT: z.enum(['console', 'smtp']).default('console'),
    MAIL_FROM: z.string().default('PoolRide <no-reply@poolride.local>'),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().int().positive().default(1025),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),

    // Places (locality search). Uses the public Photon demo unless pointed at a self-hosted instance.
    PHOTON_BASE_URL: z.string().url().default('https://photon.komoot.io'),
    PLACES_USER_AGENT: z.string().min(5).default('PoolRide/0.1 (local development)'),
    PLACES_TIMEOUT_MS: z.coerce.number().int().min(500).max(10000).default(3000),
    PLACES_CACHE_TTL_SECONDS: z.coerce.number().int().min(0).max(86400).default(600),
    PLACES_RATE_LIMIT_PER_MINUTE: z.coerce.number().int().min(1).default(30),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.JWT_SECRET === DEV_JWT_SECRET) {
      ctx.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'must be set to a unique secret in production' });
    }
    if (env.MAIL_TRANSPORT === 'smtp' && !env.SMTP_HOST) {
      ctx.addIssue({ code: 'custom', path: ['SMTP_HOST'], message: 'is required when MAIL_TRANSPORT is smtp' });
    }
  });

export type Env = z.infer<typeof envSchema>;

/** Parses and validates environment variables. Fails fast on invalid config. */
export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  return parsed.data;
}
