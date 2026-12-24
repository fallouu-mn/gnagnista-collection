import { createHmac, randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';
import type { Connexion } from '@gnagnista/shared';
import type { Base } from '../base';
import type { Contexte } from '../contexte';
import { ErreurApi } from '../erreurs';

export interface Vendeuse { id: string; email: string; sessionId: string }

export const DUREE_SESSION = 30 * 86_400_000;
export const MOT_DE_PASSE_MIN = 10;

const normaliser = (email: string) => email.trim().toLowerCase();
/** La base garde cette empreinte, jamais le jeton. Changer SESSION_SECRET déconnecte tous les appareils. */
const empreinte = ({ config }: Pick<Contexte, 'config'>, jeton: string) => createHmac('sha256', config.sessionSecret ?? 'developpement').update(jeton).digest('hex');

/** Calculé une fois : sert à répondre aussi lentement pour un e-mail inconnu que pour un mauvais mot de passe. */
let leurre: Promise<string> | undefined;

/** `cle` : l'appareil qui essaie, pour limiter les essais. */
export async function ouvrirSession(ctx: Contexte, { email, motDePasse }: Connexion, cle: string): Promise<{ email: string; jeton: string }> {
  const { base, limites, maintenant } = ctx;
  limites.connexion.prendre(cle);
  const admin = await base.adminUser.findUnique({ where: { email: normaliser(email) } });
  const juste = await verify(admin?.motDePasse ?? await (leurre ??= hash(randomBytes(16).toString('hex'))), motDePasse);
  if (!admin || !juste) throw new ErreurApi(401, 'CONNEXION_REFUSEE', 'E-mail ou mot de passe incorrect.');
  limites.connexion.oublier(cle);

  const jeton = randomBytes(32).toString('base64url');
  const t = maintenant();
  await base.$transaction([
    base.session.create({ data: { id: empreinte(ctx, jeton), adminId: admin.id, expireLe: new Date(t.getTime() + DUREE_SESSION) } }),
    base.adminUser.update({ where: { id: admin.id }, data: { derniereConnexion: t } }),
  ]);
  return { email: admin.email, jeton };
}

export async function lireSession(ctx: Contexte, jeton: string | undefined): Promise<Vendeuse | null> {
  if (!jeton) return null;
  const s = await ctx.base.session.findUnique({ where: { id: empreinte(ctx, jeton) }, include: { admin: true } });
  return s && s.expireLe > ctx.maintenant() ? { id: s.adminId, email: s.admin.email, sessionId: s.id } : null;
}

export async function fermerSession({ base }: Contexte, v: Vendeuse): Promise<void> {
  await base.session.deleteMany({ where: { id: v.sessionId } });
}

/** Redemandé pour changer un numéro ou un lien de paiement. */
export async function motDePasseJuste({ base, limites }: Contexte, v: Vendeuse, motDePasse: string): Promise<boolean> {
  limites.motDePasse.prendre(v.id);
  const { motDePasse: garde } = await base.adminUser.findUniqueOrThrow({ where: { id: v.id } });
  const juste = await verify(garde, motDePasse);
  if (juste) limites.motDePasse.oublier(v.id);
  return juste;
}

export const compteExiste = async (base: Base, email: string) => (await base.adminUser.count({ where: { email: normaliser(email) } })) > 0;

/** Crée le compte, ou remplace son mot de passe et ferme toutes ses sessions. */
export async function enregistrerCompte(base: Base, email: string, motDePasse: string): Promise<void> {
  const empreinteMdp = await hash(motDePasse);
  await base.$transaction(async (tx) => {
    const { id } = await tx.adminUser.upsert({
      where: { email: normaliser(email) }, update: { motDePasse: empreinteMdp }, create: { email: normaliser(email), motDePasse: empreinteMdp },
    });
    await tx.session.deleteMany({ where: { adminId: id } });
  });
}
