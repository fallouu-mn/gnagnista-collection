import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import {
  type CommandeCreee, type CommandeSuivie, detailTaille, fcfa, lienWhatsApp, messageCommande, NOM_MOYEN, type NouvelleCommande, optionPaiement,
  type OptionPaiement, type PanierCorrige, prixActif, promoActive, reference, total,
} from '@gnagnista/shared';
import type { Tx } from '../base';
import type { Contexte } from '../contexte';
import { sqlDate } from '../dates';
import { champInvalide, ErreurApi, introuvable } from '../erreurs';
import type { Order, Prisma } from '../generated/prisma/client';
import { adresseMedia } from '../medias';
import { demanderLien } from '../paiement/fournisseur';
import { creerAlertes } from './alertes';
import { lireReglages, type ReglagesLus, retraitPropose } from './reglages';
import { passerStatut } from './stock';

const empreinte = (jeton: string) => createHash('sha256').update(jeton).digest('hex');

type Demande = { varianteId: string; quantite: number }[];
type LignePanier = PanierCorrige['lignes'][number];

/** Relit prix, promos et stock. Rien de ce qu'envoie le navigateur ne sert au calcul, sauf l'identifiant et la quantité. */
async function relirePanier({ base, config, maintenant }: Contexte, demande: Demande): Promise<{ panier: PanierCorrige; parti: LignePanier | undefined }> {
  const variantes = await base.variant.findMany({
    where: { id: { in: demande.map((l) => l.varianteId) }, produit: { statut: 'EN_LIGNE' } },
    include: { produit: { include: { medias: { where: { type: 'PHOTO' }, orderBy: { ordre: 'asc' }, take: 1 } } } },
  });
  const t = maintenant();
  const lignes: LignePanier[] = [];
  let parti: LignePanier | undefined;
  for (const { varianteId, quantite } of demande) {
    const v = variantes.find((x) => x.id === varianteId);
    if (!v) continue;
    const p = v.produit;
    const ligne = {
      varianteId, slug: p.slug, nom: p.nom, taille: v.taille, couleur: v.couleur, photo: p.medias[0] ? adresseMedia(config, p.medias[0].cloudinaryId) : null,
      prixUnitaire: prixActif(p, t), promo: promoActive(p, t), quantite: Math.min(quantite, v.stock), stock: v.stock,
    };
    lignes.push(ligne);
    if (v.stock < quantite) parti ??= ligne;
  }
  return { panier: { lignes, total: total(lignes) }, parti };
}

/** Deux lignes de la même taille n'en font qu'une : sinon, chacune passerait le contrôle du stock séparément. */
function regrouper(lignes: Demande): Demande {
  const parId = new Map<string, number>();
  for (const l of lignes) parId.set(l.varianteId, (parId.get(l.varianteId) ?? 0) + l.quantite);
  return [...parId].map(([varianteId, quantite]) => ({ varianteId, quantite }));
}

export async function creerCommande(ctx: Contexte, c: NouvelleCommande): Promise<CommandeCreee> {
  const { base, maintenant } = ctx;
  const demande = regrouper(c.lignes);
  const [reglages, { panier, parti }] = await Promise.all([lireReglages(base), relirePanier(ctx, demande)]);
  if (c.mode === 'RETRAIT' && !retraitPropose(reglages.apropos)) throw champInvalide('mode', 'Le retrait sur place n’est pas proposé. Choisissez la livraison.');
  if (parti) {
    const reste = parti.stock === 1 ? 'qu’une pièce' : `que ${parti.stock} pièces`;
    throw new ErreurApi(409, 'STOCK_INSUFFISANT', parti.stock === 0
      ? `${parti.nom} n’est plus disponible en ${detailTaille(parti.taille)}.`
      : `Il ne reste ${reste} de ${parti.nom} en ${detailTaille(parti.taille)}.`, { suite: { panier } });
  }
  if (panier.lignes.length !== demande.length || panier.total !== c.totalVu) {
    throw new ErreurApi(409, 'PANIER_CHANGE', 'Votre panier a changé. Vérifiez le nouveau total.', { suite: { panier } });
  }

  const jeton = randomBytes(32).toString('base64url');
  const creeLe = maintenant();
  const commande = await base.$transaction(async (tx) => {
    const cree = await tx.order.create({
      data: {
        jeton: empreinte(jeton), prenom: c.prenom, telephone: c.telephone, mode: c.mode, quartier: c.mode === 'LIVRAISON' ? c.quartier : null, paiement: c.paiement,
        statut: c.paiement ? 'PAIEMENT_ATTENDU' : 'NOUVELLE', total: panier.total, creeLe, modifieLe: creeLe,
        lignes: { create: panier.lignes.map(({ varianteId, nom, taille, couleur, promo, prixUnitaire, quantite }) => ({ varianteId, nom, taille, couleur, promo, prixUnitaire, quantite })) },
      },
      include: AVEC_LIGNES,
    });
    // Un paiement seulement commencé ne dérange pas la vendeuse : l'alerte vient avec « J'ai payé ».
    if (!c.paiement) {
      const articles = panier.lignes.reduce((n, l) => n + l.quantite, 0);
      await creerAlertes(tx, [{
        type: 'COMMANDE', cle: `commande:${cree.id}`, commandeId: cree.id, creeLe,
        message: `Nouvelle commande ${reference(cree.numero)} : ${articles} article${articles > 1 ? 's' : ''}, ${fcfa(cree.total)}`,
      }]);
    }
    return cree;
  });
  return {
    reference: reference(commande.numero), jeton, total: commande.total,
    whatsappUrl: commande.paiement ? null : lienCommande(ctx, reglages, commande, false),
    paiement: await optionDe(ctx, reglages, commande),
  };
}

const AVEC_LIGNES = {
  lignes: { orderBy: { id: 'asc' }, include: { variante: { select: { produit: { select: { slug: true } } } } } },
} satisfies Prisma.OrderInclude;
type CommandeLue = Prisma.OrderGetPayload<{ include: typeof AVEC_LIGNES }>;

function lienCommande({ config }: Contexte, r: ReglagesLus, c: CommandeLue, paye: boolean): string {
  return lienWhatsApp(r.numeroWhatsapp, messageCommande({
    reference: reference(c.numero), prenom: c.prenom ?? '', telephone: c.telephone, payePar: paye ? c.paiement : null,
    livraison: c.mode === 'RETRAIT' ? { mode: 'RETRAIT', ville: r.apropos.ville } : { mode: 'LIVRAISON', quartier: c.quartier ?? '' },
    // Un article effacé depuis n'a plus de page : le lien mène à la boutique.
    lignes: c.lignes.map((l) => ({ ...l, url: config.siteUrl + (l.variante ? `/produit/${l.variante.produit.slug}` : '/boutique') })),
  }));
}

/** Le lien Orange se demande seulement tant que la commande attend son paiement. */
async function optionDe({ orange }: Contexte, r: ReglagesLus, c: Order): Promise<OptionPaiement | null> {
  if (!c.paiement) return null;
  const lien = c.paiement === 'ORANGE_MONEY' && c.statut === 'PAIEMENT_ATTENDU'
    ? await demanderLien(orange, { reference: reference(c.numero), montant: c.total }) : null;
  return optionPaiement(c.paiement, c.total, { beneficiaire: r.beneficiaire, numero: r.numeroPaiement, lienWave: r.lienWave }, lien);
}

/** GNA-0042 donne 42. Une autre écriture du même numéro n'est pas acceptée. */
export function numeroDe(ref: string): number | null {
  const numero = Number(/^GNA-(\d{4,9})$/.exec(ref)?.[1]);
  return numero && reference(numero) === ref ? numero : null;
}

/** Mauvais jeton, jeton absent ou référence inconnue : la même réponse, pour ne rien révéler. */
async function parJeton(base: Tx, ref: string, jeton: string | undefined): Promise<CommandeLue> {
  const numero = numeroDe(ref);
  const c = numero && jeton ? await base.order.findUnique({ where: { numero }, include: AVEC_LIGNES }) : null;
  if (!c || !timingSafeEqual(Buffer.from(c.jeton), Buffer.from(empreinte(jeton!)))) throw introuvable('Cette commande n’existe pas.');
  return c;
}

export async function suivreCommande(ctx: Contexte, ref: string, jeton: string | undefined): Promise<CommandeSuivie> {
  const c = await parJeton(ctx.base, ref, jeton);
  return { reference: ref, statut: c.statut, total: c.total, paiement: await optionDe(ctx, await lireReglages(ctx.base), c) };
}

/** « J'ai payé » : réserve le stock et prévient la vendeuse. Un deuxième appel renvoie le même lien sans rien changer. */
export async function capturer(ctx: Contexte, ref: string, jeton: string | undefined): Promise<{ whatsappUrl: string }> {
  const c = await parJeton(ctx.base, ref, jeton);
  const creeLe = ctx.maintenant();
  await ctx.base.$transaction(async (tx) => {
    const { dejaFait, manques } = await passerStatut(tx, c.id, 'A_VERIFIER', creeLe, { siDeja: true, refus: 'Cette commande n’attend plus de paiement.' });
    if (dejaFait) return;
    const manque = manques.map((m) => `${m.nombre} x ${m.nom}, ${detailTaille(m.taille)}`).join(' ; ');
    await creerAlertes(tx, [{
      type: 'PAIEMENT_A_VERIFIER', cle: `paiement:${c.id}`, commandeId: c.id, creeLe,
      message: `Paiement ${c.paiement ? `${NOM_MOYEN[c.paiement]} ` : ''}à vérifier : ${ref}, ${fcfa(c.total)}${manque && `. Attention, il manque : ${manque}`}`,
    }]);
  });
  return { whatsappUrl: lienCommande(ctx, await lireReglages(ctx.base), c, true) };
}

/** « Oui, c'est envoyé ». La première réponse compte ; répéter ne change rien. */
export async function confirmerEnvoi({ base, maintenant }: Contexte, ref: string, jeton: string | undefined): Promise<void> {
  const c = await parJeton(base, ref, jeton);
  // Tant qu'elle n'a pas dit avoir payé, elle n'a aucun message à envoyer.
  if (c.statut === 'PAIEMENT_ATTENDU') throw new ErreurApi(409, 'PASSAGE_REFUSE', 'Cette commande attend encore son paiement.');
  // En SQL pour ne pas toucher à modifie_le, qui sert au rappel des paiements.
  await base.$executeRaw`UPDATE "orders" SET "envoi_confirme_le" = ${sqlDate(maintenant())}::text::timestamp WHERE "id" = ${c.id} AND "envoi_confirme_le" IS NULL`;
}

export async function abandonner(ctx: Contexte, ref: string, jeton: string | undefined): Promise<void> {
  const c = await parJeton(ctx.base, ref, jeton);
  await ctx.base.$transaction(async (tx) => {
    // PASSAGES permet d'annuler d'autres statuts, mais seulement à la vendeuse.
    const [actuelle] = await tx.$queryRaw<{ statut: string }[]>`SELECT "statut"::text AS "statut" FROM "orders" WHERE "id" = ${c.id} FOR UPDATE`;
    if (actuelle?.statut !== 'PAIEMENT_ATTENDU') throw new ErreurApi(409, 'PASSAGE_REFUSE', 'Cette commande ne peut plus être annulée ici.');
    await passerStatut(tx, c.id, 'ANNULEE', ctx.maintenant());
  });
}
