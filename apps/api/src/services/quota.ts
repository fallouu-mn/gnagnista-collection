import { MESSAGE_QUOTA, QUOTA_ALERTE } from '@gnagnista/shared';
import type { Contexte } from '../contexte';
import { jourDe } from '../dates';
import { enEconomie } from './videos';

interface Mesure { used_percent?: number }
interface Usage { credits?: Mesure; bandwidth?: Mesure; storage?: Mesure; transformations?: Mesure }

/** Part de l'offre Cloudinary déjà prise, sur les 30 derniers jours. null : illisible. */
async function lireQuota({ config, reseau }: Contexte): Promise<number | null> {
  const { cloudName, apiKey, apiSecret } = config.cloudinary!;
  const r = await reseau(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/usage`, {
    headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}` }, signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) return null;
  const u = (await r.json()) as Usage;
  // L'offre gratuite compte en crédits. Les autres ont une limite pour chaque chose : la plus proche compte.
  const parts = (u.credits ? [u.credits] : [u.bandwidth, u.storage, u.transformations]).flatMap((m) => (typeof m?.used_percent === 'number' ? [m.used_percent] : []));
  return parts.length ? Math.max(...parts) : null;
}

/** À 70 %, une alerte pour Gnagna, une fois par mois. À 90 %, les vidéos s'arrêtent : ce qui reste est pour les photos. Quota illisible : les vidéos continuent. */
export async function surveillerQuota(ctx: Contexte): Promise<void> {
  if (!ctx.config.cloudinary) return;
  const avant = enEconomie(ctx);
  let raison = 'réponse sans quota';
  // Le nom de l'erreur seulement : son texte peut citer l'adresse.
  const part = await lireQuota(ctx).catch((e: unknown) => { raison = (e as Error).name; return null; });
  ctx.quota.part = part;
  if (part === null) ctx.journal.warn({ raison }, 'quota Cloudinary illisible : les vidéos continuent, nouvel essai dans une heure');
  else {
    ctx.journal.info({ part: Math.round(part) }, 'quota Cloudinary');
    if (part >= QUOTA_ALERTE) {
      const t = ctx.maintenant();
      await ctx.base.siteAlert.createMany({ data: [{ cle: `quota-videos:${jourDe(t).slice(0, 7)}`, message: MESSAGE_QUOTA, creeLe: t }], skipDuplicates: true });
    }
  }
  // Les pages ouvertes chez les clientes le savent tout de suite.
  if (enEconomie(ctx) !== avant) ctx.version.changer();
}
