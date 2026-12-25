import type { ActionVisite, EnvoiEvenements, Statistiques, VisiteuseDetail, VisiteuseResume } from '@gnagnista/shared';
import { reference } from '@gnagnista/shared';
import type { Base, Tx } from '../base';
import type { Contexte } from '../contexte';
import { debutDuJour, ilYA, JOUR, jourDe, sqlDate } from '../dates';
import { introuvable } from '../erreurs';
import type { Prisma } from '../generated/prisma/client';
import { sansAccent } from '../texte';
import { numeroDe } from './commandes';

/** Le détail s'efface après 30 jours ; seuls les totaux restent. */
const CONSERVATION = 30 * JOUR;
/** Un envoi peut attendre une connexion, mais pas plus d'un jour. */
const RETARD_MAX = JOUR;

const ROBOT = /bot\b|bots\b|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|^whatsapp\/|telegram|curl|wget|python|okhttp|axios|postman|\bnode\b|undici/i;
/** Une demande sans navigateur annoncé vient d'un programme. */
export const estRobot = (navigateur: string | undefined) => !navigateur || ROBOT.test(navigateur);

export function appareilDe(navigateur: string): string {
  if (/ipad|tablet|playbook|silk|android(?!.*mobile)/i.test(navigateur)) return 'tablette';
  return /mobi|iphone|ipod|android/i.test(navigateur) ? 'telephone' : 'ordinateur';
}

const PROVENANCES: [RegExp, string][] = [
  [/tiktok/, 'TikTok'], [/snapchat/, 'Snapchat'], [/whatsapp|wa\.me/, 'WhatsApp'], [/google/, 'Google'], [/instagram/, 'Instagram'], [/facebook|fb\.|^fb$/, 'Facebook'],
];
/** Une liste courte : un texte libre dans l'adresse ne doit pas créer des provenances à l'infini. */
export function provenanceDe(texte: string | undefined): string {
  const t = sansAccent(texte ?? '');
  if (!t || t === 'direct') return 'direct';
  return PROVENANCES.find(([motif]) => motif.test(t))?.[1] ?? 'Autre';
}

/** Garde l'ordre et les écarts entre actions, même si l'horloge du téléphone est fausse. */
function recaler(dates: Date[], maintenant: Date): Date[] {
  const derniere = Math.max(...dates.map((d) => d.getTime()));
  const juste = derniere <= maintenant.getTime() && derniere >= maintenant.getTime() - RETARD_MAX;
  const ecart = juste ? 0 : maintenant.getTime() - derniere;
  return dates.map((d) => new Date(Math.max(d.getTime() + ecart, maintenant.getTime() - RETARD_MAX)));
}

export async function recevoirEvenements({ base, maintenant }: Contexte, { visiteuse: id, provenance, evenements }: EnvoiEvenements, navigateur: string): Promise<void> {
  const t = maintenant();
  const source = provenanceDe(provenance);
  await base.visitor.createMany({ data: { id, provenance: source, appareil: appareilDe(navigateur), premiere: t, derniere: t }, skipDuplicates: true });
  await base.visitor.update({ where: { id }, data: { derniere: t } });
  // Venue d'abord en direct, puis par TikTok : TikTok en dit plus.
  if (source !== 'direct') await base.visitor.updateMany({ where: { id, provenance: 'direct' }, data: { provenance: source } });

  const demandes = [...new Set(evenements.flatMap((e) => e.produitId ?? []))];
  const produits = new Set((await base.product.findMany({ where: { id: { in: demandes } }, select: { id: true } })).map((p) => p.id));
  const { commandes, effacees } = await rattacherCommandes(base, id, evenements, t);
  const dates = recaler(evenements.map((e) => new Date(e.date)), t);
  await base.visitorEvent.createMany({
    data: evenements.map(({ action, produitId, detail }, i) => ({
      visiteuseId: id, action, detail: !detail || effacees.has(detail) ? null : detail, date: dates[i]!,
      produitId: produitId && produits.has(produitId) ? produitId : null, commandeId: commandes.get(detail ?? '') ?? null,
    })),
  });
}

/**
 * Quand la cliente ouvre WhatsApp ou un paiement, `detail` porte la référence de sa commande.
 * Une commande déjà rattachée à une autre visiteuse, ou ancienne, ne change pas de main.
 * Une cliente effacée le reste : ni lien, ni référence dans le journal, même si son téléphone envoie ses actions en retard.
 */
async function rattacherCommandes(base: Base, visiteuseId: string, evenements: EnvoiEvenements['evenements'], maintenant: Date): Promise<{ commandes: Map<string, string>; effacees: Set<string> }> {
  const refs = new Set(evenements.filter((e) => e.action === 'WHATSAPP_OUVERT' || e.action === 'PAIEMENT_OUVERT').map((e) => e.detail ?? ''));
  const commandes = new Map<string, string>();
  const effacees = new Set<string>();
  for (const ref of refs) {
    const numero = numeroDe(ref);
    if (!numero) continue;
    // En SQL pour ne pas toucher à modifie_le, qui sert au rappel des paiements.
    await base.$executeRaw`UPDATE "orders" SET "visiteuse_id" = ${visiteuseId}
      WHERE "numero" = ${numero} AND "visiteuse_id" IS NULL AND "prenom" IS NOT NULL AND "cree_le" >= ${sqlDate(ilYA(maintenant, RETARD_MAX))}::text::timestamp`;
    const c = await base.order.findUnique({ where: { numero }, select: { id: true, prenom: true, visiteuseId: true } });
    if (c?.prenom === null) effacees.add(ref);
    else if (c?.visiteuseId === visiteuseId) commandes.set(ref, c.id);
  }
  return { commandes, effacees };
}

interface TotalJour { jour: string; provenance: string; visiteuses: number; produitsVus: number; ajoutsPanier: number; whatsapp: number }

/** Dans daily_stats, à côté des provenances : les visiteuses distinctes des 30 jours qui finissent ce jour-là. */
export const SUR_30_JOURS = '30 jours';

/** Chaque nombre compte des visiteuses, une fois par jour. */
const totauxParJour = (base: Tx, depuis: Date) => base.$queryRaw<TotalJour[]>`
  SELECT to_char(e."date", 'YYYY-MM-DD') AS "jour", v."provenance",
    count(DISTINCT v."id")::int AS "visiteuses",
    (count(DISTINCT v."id") FILTER (WHERE e."action" = 'PRODUIT_VU'))::int AS "produitsVus",
    (count(DISTINCT v."id") FILTER (WHERE e."action" = 'PANIER_AJOUT'))::int AS "ajoutsPanier",
    (count(DISTINCT v."id") FILTER (WHERE e."action" = 'WHATSAPP_OUVERT'))::int AS "whatsapp"
  FROM "visitor_events" e JOIN "visitors" v ON v."id" = e."visiteuse_id"
  WHERE e."date" >= ${sqlDate(depuis)}::text::timestamp GROUP BY 1, 2`;

/** Chaque nombre compte des visiteuses distinctes sur toute la période. Une visiteuse n'a qu'une provenance : la somme des lignes reste juste. */
const totauxPeriode = (base: Tx, debut: Date, fin: Date) => base.$queryRaw<Omit<TotalJour, 'jour'>[]>`
  SELECT v."provenance", count(DISTINCT v."id")::int AS "visiteuses",
    (count(DISTINCT v."id") FILTER (WHERE e."action" = 'PRODUIT_VU'))::int AS "produitsVus",
    (count(DISTINCT v."id") FILTER (WHERE e."action" = 'PANIER_AJOUT'))::int AS "ajoutsPanier",
    (count(DISTINCT v."id") FILTER (WHERE e."action" = 'WHATSAPP_OUVERT'))::int AS "whatsapp"
  FROM "visitor_events" e JOIN "visitors" v ON v."id" = e."visiteuse_id"
  WHERE e."date" >= ${sqlDate(debut)}::text::timestamp AND e."date" < ${sqlDate(fin)}::text::timestamp GROUP BY 1`;
const somme = (lignes: Omit<TotalJour, 'jour'>[], champ: 'visiteuses' | 'produitsVus' | 'ajoutsPanier' | 'whatsapp') => lignes.reduce((s, l) => s + l[champ], 0);

/** Un jour plus ancien ne reçoit plus d'actions : son total est définitif. */
const joursMouvants = (maintenant: Date) => ilYA(debutDuJour(maintenant), 2 * JOUR);

export async function cumulerVisites({ base, maintenant }: Contexte): Promise<void> {
  const t = maintenant();
  await compterSur30Jours(base, t);
  const mouvants = joursMouvants(t);
  const lignes = (await totauxParJour(base, new Date(0))).map(({ jour, ...l }) => ({ ...l, jour: new Date(`${jour}T00:00:00.000Z`) }));
  await base.$transaction(async (tx) => {
    // Les derniers jours se recalculent en entier. Les autres s'ajoutent seulement s'ils manquent, après une longue panne.
    await tx.dailyStat.deleteMany({ where: { jour: { gte: mouvants }, provenance: { not: SUR_30_JOURS } } });
    const connus = new Set((await tx.dailyStat.findMany({ where: { provenance: { not: SUR_30_JOURS } }, select: { jour: true }, distinct: ['jour'] })).map((l) => jourDe(l.jour)));
    await tx.dailyStat.createMany({ data: lignes.filter((l) => !connus.has(jourDe(l.jour))), skipDuplicates: true });
  });
}

/**
 * L'écart sur 30 jours se compare à une période dont le détail est déjà effacé : on garde donc ce nombre, chaque jour.
 * Hier se recompte au premier passage après minuit, avant l'effacement. Ensuite il manque du détail : le plus grand nombre est le bon.
 */
async function compterSur30Jours(base: Base, maintenant: Date): Promise<void> {
  const aujourdhui = debutDuJour(maintenant);
  for (const jour of [ilYA(aujourdhui, JOUR), aujourdhui]) {
    const nombre = somme(await totauxPeriode(base, ilYA(jour, 29 * JOUR), new Date(jour.getTime() + JOUR)), 'visiteuses');
    if (nombre === 0) continue;
    await base.$executeRaw`INSERT INTO "daily_stats" ("jour", "provenance", "visiteuses") VALUES (${jourDe(jour)}::text::date, ${SUR_30_JOURS}, ${nombre})
      ON CONFLICT ("jour", "provenance") DO UPDATE SET "visiteuses" = GREATEST("daily_stats"."visiteuses", EXCLUDED."visiteuses")`;
  }
}

export async function effacerVisites({ base, maintenant }: Contexte): Promise<void> {
  const limite = ilYA(maintenant(), CONSERVATION);
  await base.visitorEvent.deleteMany({ where: { date: { lt: limite } } });
  await base.visitor.deleteMany({ where: { derniere: { lt: limite } } });
}

const PRODUITS_MAX = 20;

export async function lireStatistiques({ base, maintenant }: Contexte, jours: 1 | 7 | 30): Promise<Statistiques> {
  const t = maintenant();
  const debut = ilYA(debutDuJour(t), (jours - 1) * JOUR);
  const avant = ilYA(debut, jours * JOUR);
  const [periode, quotidien, precedentes, produits] = await Promise.all([
    totauxPeriode(base, debut, new Date(debutDuJour(t).getTime() + JOUR)),
    totauxParJour(base, debut),
    jours === 30
      ? base.dailyStat.findUnique({ where: { jour_provenance: { jour: ilYA(debut, JOUR), provenance: SUR_30_JOURS } } }).then((l) => l?.visiteuses ?? 0)
      : totauxPeriode(base, avant, debut).then((lignes) => somme(lignes, 'visiteuses')),
    produitsRegardes(base, debut),
  ]);
  return {
    jours, visiteuses: somme(periode, 'visiteuses'), precedentes,
    // Une cliente venue trois jours compte chaque jour ici, mais une seule fois dans `visiteuses`.
    parJour: Array.from({ length: jours }, (_, i) => {
      const jour = jourDe(new Date(debut.getTime() + i * JOUR));
      return { jour, visiteuses: somme(quotidien.filter((l) => l.jour === jour), 'visiteuses') };
    }),
    parcours: { produitVu: somme(periode, 'produitsVus'), panier: somme(periode, 'ajoutsPanier'), whatsapp: somme(periode, 'whatsapp') },
    provenances: periode.map((l) => ({ nom: l.provenance, visiteuses: l.visiteuses })).sort((x, y) => y.visiteuses - x.visiteuses),
    produits,
  };
}

async function produitsRegardes(base: Base, debut: Date): Promise<Statistiques['produits']> {
  const [actions, lignes] = await Promise.all([
    base.visitorEvent.groupBy({ by: ['produitId', 'action'], where: { date: { gte: debut }, produitId: { not: null }, action: { in: ['PRODUIT_VU', 'PANIER_AJOUT'] } }, _count: true }),
    // Une commande annulée, ou jamais payée, n'est pas une vente.
    base.orderItem.findMany({
      where: { varianteId: { not: null }, commande: { creeLe: { gte: debut }, statut: { notIn: ['ANNULEE', 'PAIEMENT_ATTENDU'] } } },
      select: { commandeId: true, variante: { select: { produitId: true } } },
    }),
  ]);
  const commandes = new Map<string, Set<string>>();
  for (const l of lignes) commandes.set(l.variante!.produitId, (commandes.get(l.variante!.produitId) ?? new Set()).add(l.commandeId));
  const nombre = (id: string, action: ActionVisite) => actions.find((a) => a.produitId === id && a.action === action)?._count ?? 0;
  const produits = await base.product.findMany({ where: { id: { in: [...actions.map((a) => a.produitId!), ...commandes.keys()] } }, select: { id: true, nom: true } });
  return produits
    .map((p) => ({ ...p, vues: nombre(p.id, 'PRODUIT_VU'), ajouts: nombre(p.id, 'PANIER_AJOUT'), commandes: commandes.get(p.id)?.size ?? 0 }))
    .sort((a, b) => b.vues - a.vues || b.commandes - a.commandes || b.ajouts - a.ajouts).slice(0, PRODUITS_MAX);
}

const COMMANDE: ActionVisite[] = ['WHATSAPP_OUVERT', 'PAIEMENT_OUVERT'];
const AVEC_ETAT = {
  _count: { select: { commandes: true } },
  evenements: { where: { action: { in: ['PANIER_AJOUT', ...COMMANDE] } }, distinct: ['action'], select: { action: true } },
} satisfies Prisma.VisitorInclude;

const versResume = (v: Prisma.VisitorGetPayload<{ include: typeof AVEC_ETAT }>): VisiteuseResume => ({
  id: v.id, numero: v.numero, provenance: v.provenance, appareil: v.appareil, derniere: v.derniere.toISOString(),
  panierSansCommande: v._count.commandes === 0 && v.evenements.some((e) => e.action === 'PANIER_AJOUT') && !v.evenements.some((e) => COMMANDE.includes(e.action)),
});

const VISITEUSES_MAX = 200;

export async function listerVisiteuses({ base }: Contexte, f: { jour?: string; provenance?: string; panierSansCommande?: boolean }): Promise<VisiteuseResume[]> {
  const conditions: Prisma.VisitorWhereInput[] = [];
  if (f.jour) {
    const debut = new Date(`${f.jour}T00:00:00.000Z`);
    conditions.push({ evenements: { some: { date: { gte: debut, lt: new Date(debut.getTime() + JOUR) } } } });
  }
  if (f.provenance) conditions.push({ provenance: provenanceDe(f.provenance) });
  if (f.panierSansCommande) conditions.push({ commandes: { none: {} }, evenements: { some: { action: 'PANIER_AJOUT' }, none: { action: { in: COMMANDE } } } });
  return (await base.visitor.findMany({ where: { AND: conditions }, include: AVEC_ETAT, orderBy: { derniere: 'desc' }, take: VISITEUSES_MAX })).map(versResume);
}

export async function lireVisiteuse({ base }: Contexte, id: string): Promise<VisiteuseDetail> {
  const v = await base.visitor.findUnique({ where: { id }, include: AVEC_ETAT });
  if (!v) throw introuvable('Cette visite a été effacée.');
  const evenements = await base.visitorEvent.findMany({
    where: { visiteuseId: id }, orderBy: [{ date: 'asc' }, { id: 'asc' }],
    include: { produit: { select: { nom: true, slug: true } }, commande: { select: { id: true, numero: true } } },
  });
  return {
    ...versResume(v),
    evenements: evenements.map((e) => ({
      action: e.action, date: e.date.toISOString(), detail: e.detail, produit: e.produit, commande: e.commande && { id: e.commande.id, reference: reference(e.commande.numero) },
    })),
  };
}
