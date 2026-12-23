import { z } from 'zod';

/** Une ligne laissée comme dans .env.example compte comme vide. */
const facultatif = z.string().trim().transform((v) => (v === '' || v.includes('...') ? undefined : v)).optional();

const Schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  SITE_URL: z.url().default('http://localhost:3000'),
  DATABASE_URL: facultatif,
  SESSION_SECRET: facultatif,
}).superRefine((c, ctx) => {
  if (c.NODE_ENV !== 'production') return;
  if (!c.DATABASE_URL) ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'obligatoire en production' });
  if ((c.SESSION_SECRET?.length ?? 0) < 32) ctx.addIssue({ code: 'custom', path: ['SESSION_SECRET'], message: '32 caractères au moins en production' });
});

export interface Config { production: boolean; port: number; siteUrl: string; databaseUrl: string | undefined; sessionSecret: string | undefined }

export function lireConfig(env: NodeJS.ProcessEnv): Config {
  const lu = Schema.safeParse(env);
  if (!lu.success) {
    // Le nom des variables, jamais leur valeur.
    throw new Error(`Configuration incomplète : ${lu.error.issues.map((i) => `${i.path.join('.')} (${i.message})`).join(', ')}`);
  }
  const c = lu.data;
  return { production: c.NODE_ENV === 'production', port: c.PORT, siteUrl: c.SITE_URL.replace(/\/$/, ''), databaseUrl: c.DATABASE_URL, sessionSecret: c.SESSION_SECRET };
}

/** Charge le .env de la racine s'il existe. Les variables déjà posées par l'hébergeur gagnent. */
export function chargerEnv(): void {
  try {
    process.loadEnvFile(new URL('../../../.env', import.meta.url));
  } catch {
    // Pas de .env : normal en production et dans les tests.
  }
}
