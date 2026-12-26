import { fcfa, finDeJournee, PASSAGES, promoActive, reference, type Statut, STATUTS } from '@gnagnista/shared';
import type { Contexte } from '../contexte';
import { HEURE, ilYA, JOUR, jourDe } from '../dates';
import type { Prisma } from '../generated/prisma/client';
import { resumeErreur } from '../journal';
import { fichierDuSite } from '../medias';
import { creerAlertes } from './alertes';
import { effacerMedia } from './cloudinary';
import { passerStatut } from './stock';
import { surveillerQuota } from './quota';
import { rangerVideos } from './videos';
import { cumulerVisites, effacerVisites } from './visites';

const CORBEILLE = 30 * JOUR;
/** Une commande est ouverte tant qu'il lui reste une étape à franchir. Une commande annulée est close, même si la vendeuse peut la reprendre. */
const OUVERTS: Statut[] = STATUTS.filter((s) => s !== 'ANNULEE' && Object.keys(PASSAGES[s]).length > 0);

async function annulerPaiementsOublies({ base, maintenant }: Contexte): Promise<void> {
  const t = maintenant();
  const oubliees = await base.order.findMany({ where: { statut: 'PAIEMENT_ATTENDU', creeLe: { lt: ilYA(t, JOUR) } }, select: { id: true } });
  for (const { id } of oubliees) {
    await base.$transaction(async (tx) => {
      // La cliente a pu toucher « J'ai payé » entre-temps : on relit, commande bloquée.
      const [c] = await tx.$queryRaw<{ statut: Statut }[]>`SELECT "statut"::text AS "statut" FROM "orders" WHERE "id" = ${id} FOR UPDATE`;
      if (c?.statut === 'PAIEMENT_ATTENDU') await passerStatut(tx, id, 'ANNULEE', t);
    });
  }
}

async function rappelerPaiements({ base, maintenant }: Contexte): Promise<void> {
  const t = maintenant();
  const enAttente = await base.order.findMany({ where: { statut: 'A_VERIFIER', modifieLe: { lt: ilYA(t, JOUR) } } });
  await creerAlertes(base, enAttente.map((c) => ({
    type: 'PAIEMENT_A_VERIFIER', cle: `paiement-24h:${c.id}`, commandeId: c.id, creeLe: t,
    message: `Paiement à vérifier depuis plus de 24 heures : ${reference(c.numero)}, ${fcfa(c.total)}`,
  })));
}

async function annoncerFinsDePromo({ base, maintenant }: Contexte): Promise<void> {
  const t = maintenant();
  const demain = finDeJournee(jourDe(new Date(t.getTime() + JOUR)));
  const produits = await base.product.findMany({ where: { statut: 'EN_LIGNE', prixPromo: { not: null }, promoFin: { gt: ilYA(demain, JOUR), lte: demain } } });
  await creerAlertes(base, produits.filter((p) => promoActive(p, t)).map((p) => ({
    // Une promo prolongée aura une autre date de fin, donc une nouvelle alerte.
    type: 'PROMO_BIENTOT_FINIE', cle: `promo:${p.id}:${jourDe(p.promoFin!)}`, produitId: p.id, creeLe: t, message: `La promo finit demain : ${p.nom}`,
  })));
}

/** Une copie d'article, une catégorie ou l'accueil peuvent montrer la même photo : elle reste alors sur Cloudinary. */
async function utiliseAilleurs({ base }: Contexte, cloudinaryId: string, produitId: string): Promise<boolean> {
  if (await base.productMedia.count({ where: { cloudinaryId, produitId: { not: produitId } } })) return true;
  if (await base.category.count({ where: { imageId: cloudinaryId } })) return true;
  const r = await base.siteSettings.findUnique({ where: { id: 1 } });
  return JSON.stringify([r?.accueil, r?.apropos]).includes(JSON.stringify(cloudinaryId));
}

async function viderCorbeille(ctx: Contexte): Promise<void> {
  const { base, config, journal, maintenant } = ctx;
  const aEffacer: Prisma.ProductWhereInput = {
    statut: 'ARCHIVE', archiveLe: { lt: ilYA(maintenant(), CORBEILLE) }, variantes: { none: { lignes: { some: { commande: { statut: { in: OUVERTS } } } } } },
  };
  for (const p of await base.product.findMany({ where: aEffacer, include: { medias: true } })) {
    let complet = true;
    for (const { cloudinaryId, type } of p.medias) {
      if (fichierDuSite(cloudinaryId) || (await utiliseAilleurs(ctx, cloudinaryId, p.id))) continue;
      complet = (await effacerMedia(ctx, cloudinaryId, type === 'VIDEO' ? 'video' : 'image')) && complet;
    }
    if (!complet) {
      journal.warn({ produit: p.id, cloudinary: config.cloudinary !== null }, 'photos pas encore effacées, nouvel essai dans une heure');
      continue;
    }
    // Les commandes gardent leur copie du nom, de la taille et du prix.
    await base.product.deleteMany({ where: { id: p.id, ...aEffacer } });
  }
}

async function effacerSessions({ base, maintenant }: Contexte): Promise<void> {
  await base.session.deleteMany({ where: { expireLe: { lte: maintenant() } } });
}

/** Une panne dans l'une n'empêche pas les autres. Chacune peut tourner deux fois sans créer de doublon. */
export async function lancerTaches(ctx: Contexte): Promise<void> {
  const visites = async () => {
    // Dans cet ordre : si le cumul échoue, le détail reste.
    await cumulerVisites(ctx);
    await effacerVisites(ctx);
  };
  for (const tache of [surveillerQuota, annulerPaiementsOublies, rappelerPaiements, annoncerFinsDePromo, visites, viderCorbeille, effacerSessions, rangerVideos]) {
    try {
      await tache(ctx);
    } catch (erreur) {
      ctx.journal.error({ tache: tache.name, ...resumeErreur(erreur) }, 'une tâche de l’heure a échoué');
    }
  }
}

/** Au démarrage, puis toutes les heures. Renvoie de quoi arrêter. */
export function programmerTaches(ctx: Contexte): () => void {
  let enCours = false;
  const tour = async () => {
    if (enCours) return;
    enCours = true;
    try { await lancerTaches(ctx); } finally { enCours = false; }
  };
  void tour();
  const minuterie = setInterval(() => void tour(), HEURE);
  return () => clearInterval(minuterie);
}
