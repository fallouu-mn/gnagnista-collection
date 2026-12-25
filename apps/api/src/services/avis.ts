import { type AvisAdmin, avisPubliable, type ModifAvis, type NouvelAvis } from '@gnagnista/shared';
import type { Tx } from '../base';
import type { Contexte } from '../contexte';
import { champInvalide, introuvable } from '../erreurs';

const CHAMPS = { id: true, nom: true, message: true, commandeId: true, accord: true, publie: true } as const;

export const listerAvis = ({ base }: Contexte): Promise<AvisAdmin[]> => base.testimonial.findMany({ orderBy: [{ ordre: 'asc' }, { creeLe: 'desc' }], select: CHAMPS });

async function verifier(tx: Tx, a: { message: string; accord: boolean; publie: boolean; commandeId: string | null }): Promise<void> {
  if (a.publie && !avisPubliable(a)) throw champInvalide('publie', 'Pour publier, il faut le texte de l’avis et l’accord de la cliente.');
  if (!a.commandeId) return;
  const commande = await tx.order.findUnique({ where: { id: a.commandeId }, select: { prenom: true } });
  if (!commande) throw champInvalide('commandeId', 'Cette commande n’existe pas.');
  // Un avis porte un nom : le relier referait ce qui a été effacé.
  if (commande.prenom === null) throw champInvalide('commandeId', 'Les informations de cette cliente sont effacées.');
}

export async function creerAvis({ base, maintenant }: Contexte, a: NouvelAvis): Promise<AvisAdmin> {
  const avis = { ...a, commandeId: a.commandeId ?? null, accord: a.accord ?? false, publie: a.publie ?? false };
  await verifier(base, avis);
  return base.testimonial.create({ data: { ...avis, creeLe: maintenant() }, select: CHAMPS });
}

export async function modifierAvis({ base }: Contexte, id: string, m: ModifAvis): Promise<AvisAdmin> {
  return base.$transaction(async (tx) => {
    const avant = await tx.testimonial.findUnique({ where: { id }, select: CHAMPS });
    if (!avant) throw introuvable('Cet avis n’existe plus.');
    await verifier(tx, { ...avant, ...Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined)) });
    return tx.testimonial.update({ where: { id }, data: m, select: CHAMPS });
  });
}

export async function supprimerAvis({ base }: Contexte, id: string): Promise<void> {
  await base.testimonial.deleteMany({ where: { id } });
}
