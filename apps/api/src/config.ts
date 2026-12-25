import { z } from 'zod';

/** Une ligne laissée comme dans .env.example compte comme vide. */
const facultatif = z.string().trim().transform((v) => (v === '' || v.includes('...') ? undefined : v)).optional();

const Schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(0).max(65535).default(3000),
  SITE_URL: facultatif.pipe(z.url().optional()),
  /** Donnée par Render : l'adresse en onrender.com. Elle sert tant que SITE_URL est vide. */
  RENDER_EXTERNAL_URL: facultatif.pipe(z.url().optional()),
  DATABASE_URL: facultatif,
  SESSION_SECRET: facultatif,
  CLOUDINARY_CLOUD_NAME: facultatif,
  CLOUDINARY_API_KEY: facultatif,
  CLOUDINARY_API_SECRET: facultatif,
  /** « 1 » pendant l'essai : hors de Google, et la page de contrôle /essai. */
  ESSAI: facultatif,
  /** « 1 » : migrations et réglages de départ avant d'ouvrir le site, quand l'hébergeur n'a pas de commande pour ça. */
  PREPARER_BASE: facultatif,
  /** Nombre de relais entre la visiteuse et le serveur. Trop petit, toutes les visiteuses n'en font qu'une ; trop grand, une adresse peut être inventée. */
  RELAIS: facultatif.transform((v) => v ?? '1').pipe(z.coerce.number<string>().int().min(1).max(5)),
  ORANGE_CLIENT_ID: facultatif,
  ORANGE_CLIENT_SECRET: facultatif,
  ORANGE_CODE_MARCHAND: facultatif,
}).superRefine((c, ctx) => {
  if (c.NODE_ENV !== 'production') return;
  if (!c.SITE_URL && !c.RENDER_EXTERNAL_URL) ctx.addIssue({ code: 'custom', path: ['SITE_URL'], message: 'obligatoire en production' });
  if (!c.DATABASE_URL) ctx.addIssue({ code: 'custom', path: ['DATABASE_URL'], message: 'obligatoire en production' });
  if ((c.SESSION_SECRET?.length ?? 0) < 32) ctx.addIssue({ code: 'custom', path: ['SESSION_SECRET'], message: '32 caractères au moins en production' });
});

export interface AccesCloudinary { cloudName: string; apiKey: string; apiSecret: string }
export interface AccesOrange { clientId: string; clientSecret: string; codeMarchand: string }

export interface Config {
  production: boolean;
  port: number;
  siteUrl: string;
  databaseUrl: string | undefined;
  sessionSecret: string | undefined;
  essai: boolean;
  preparerBase: boolean;
  relais: number;
  /** null tant que les trois variables ne sont pas remplies. */
  cloudinary: AccesCloudinary | null;
  orange: AccesOrange | null;
}

export function lireConfig(env: NodeJS.ProcessEnv): Config {
  const lu = Schema.safeParse(env);
  if (!lu.success) {
    // Le nom des variables, jamais leur valeur.
    throw new Error(`Configuration incomplète : ${lu.error.issues.map((i) => `${i.path.join('.')} (${i.message})`).join(', ')}`);
  }
  const c = lu.data;
  const { CLOUDINARY_CLOUD_NAME: cloudName, CLOUDINARY_API_KEY: apiKey, CLOUDINARY_API_SECRET: apiSecret } = c;
  const { ORANGE_CLIENT_ID: clientId, ORANGE_CLIENT_SECRET: clientSecret, ORANGE_CODE_MARCHAND: codeMarchand } = c;
  return {
    production: c.NODE_ENV === 'production', port: c.PORT, siteUrl: (c.SITE_URL ?? c.RENDER_EXTERNAL_URL ?? 'http://localhost:3000').replace(/\/$/, ''), databaseUrl: c.DATABASE_URL, sessionSecret: c.SESSION_SECRET,
    essai: c.ESSAI === '1', preparerBase: c.PREPARER_BASE === '1', relais: c.RELAIS,
    cloudinary: cloudName && apiKey && apiSecret ? { cloudName, apiKey, apiSecret } : null,
    orange: clientId && clientSecret && codeMarchand ? { clientId, clientSecret, codeMarchand } : null,
  };
}

/** Charge le .env de la racine s'il existe. Les variables déjà posées par l'hébergeur gagnent. */
export function chargerEnv(): void {
  try {
    process.loadEnvFile(new URL('../../../.env', import.meta.url));
  } catch {
    // Pas de .env : normal en production et dans les tests.
  }
}
