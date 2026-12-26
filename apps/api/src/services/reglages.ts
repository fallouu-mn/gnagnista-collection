import { A_DEUX_DEPART, type AccueilAdmin, articlesDesVideos, type Apropos, type ModifReglages, type Reglages, type ReglagesAdmin, REGLAGES_PROTEGES, videosMontrees } from '@gnagnista/shared';
import { json, type Tx } from '../base';
import type { Contexte } from '../contexte';
import { champInvalide } from '../erreurs';
import type { SiteSettings } from '../generated/prisma/client';
import { adresseMedia, identifiantMedia } from '../medias';
import { motDePasseJuste, type Vendeuse } from './connexion';

const ACCUEIL_VIDE: AccueilAdmin = { videos: [], phrases: [], aDeux: A_DEUX_DEPART };
const APROPOS_VIDE: Apropos = {
  photo: null, nom: '', titre: '', activite: '', diplome: '', histoire: '', lancement: '',
  ville: '', zones: '', delai: '', fraisLivraison: '', retrait: '', echanges: '', horaires: '',
};

export type ReglagesLus = Omit<SiteSettings, 'accueil' | 'apropos'> & { accueil: AccueilAdmin; apropos: Apropos };

/** La seule ligne de réglages, créée avec ses valeurs par défaut si elle manque. */
export async function lireReglages(base: Tx): Promise<ReglagesLus> {
  const r = await base.siteSettings.findUnique({ where: { id: 1 } })
    ?? await base.siteSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  return { ...r, accueil: { ...ACCUEIL_VIDE, ...(r.accueil as object) }, apropos: { ...APROPOS_VIDE, ...(r.apropos as object) } };
}

export const retraitPropose = (a: Apropos) => (a.retrait && a.ville ? { ville: a.ville } : null);

type AvecPages = { accueil: AccueilAdmin; apropos: Apropos };
const changerMedias = ({ accueil, apropos }: AvecPages, changer: (id: string, genre: 'image' | 'video') => string): AvecPages => ({
  accueil: {
    ...accueil,
    videos: accueil.videos.map((v) => ({ ...v, id: changer(v.id, 'video'), affiche: v.affiche && changer(v.affiche, 'image') })),
    aDeux: { ...accueil.aDeux, duos: accueil.aDeux.duos.map((d) => ({ ...d, photo: d.photo && changer(d.photo, 'image') })) },
  },
  apropos: { ...apropos, photo: apropos.photo && changer(apropos.photo, 'image') },
});
/** Avec des adresses prêtes à afficher, dans la boutique comme dans l'admin. */
const pagesAffichables = (config: Contexte['config'], r: AvecPages) => changerMedias(r, (id, genre) => adresseMedia(config, id, genre));

/** Ce que tout le monde peut lire. Aucun réglage de paiement ici. */
export async function reglagesPublics({ base, config }: Contexte): Promise<Reglages> {
  const r = await lireReglages(base);
  const vises = articlesDesVideos(r.accueil.videos);
  const enLigne = vises.length ? await base.product.findMany({ where: { slug: { in: vises }, statut: 'EN_LIGNE' }, select: { slug: true } }) : [];
  // Les duos ont leur propre route : ici, on verrait aussi ceux qui sont cachés.
  const { accueil: { videos, phrases }, apropos } = pagesAffichables(config, r);
  return {
    whatsapp: r.numeroWhatsapp,
    reseaux: { tiktok: r.tiktok, snapchat: r.snapchat },
    retrait: retraitPropose(r.apropos),
    accueil: { videos: videosMontrees(videos, (slug) => enLigne.some((p) => p.slug === slug)), phrases }, apropos,
  };
}

export async function reglagesAdmin({ base, config }: Contexte): Promise<ReglagesAdmin> {
  const r = await lireReglages(base);
  return {
    numeroWhatsapp: r.numeroWhatsapp, numeroPaiement: r.numeroPaiement, beneficiaire: r.beneficiaire, lienWave: r.lienWave, orangeActif: config.orange !== null,
    seuilStock: r.seuilStock, tiktok: r.tiktok, snapchat: r.snapchat, ...pagesAffichables(config, r),
  };
}

export async function modifierReglages(ctx: Contexte, v: Vendeuse, { motDePasse, accueil, apropos, ...m }: ModifReglages): Promise<ReglagesAdmin> {
  if (REGLAGES_PROTEGES.some((c) => m[c] !== undefined) && !(await motDePasseJuste(ctx, v, motDePasse ?? ''))) throw champInvalide('motDePasse', 'Mot de passe incorrect.');
  const actuels = await lireReglages(ctx.base);
  // La base garde des identifiants, pas des adresses.
  const pages = changerMedias({ accueil: { ...actuels.accueil, ...accueil, aDeux: accueil?.aDeux ?? actuels.accueil.aDeux }, apropos: apropos ?? actuels.apropos }, (id) => identifiantMedia(ctx.config, id));
  await ctx.base.siteSettings.update({ where: { id: 1 }, data: { ...m, ...(accueil && { accueil: json(pages.accueil) }), ...(apropos && { apropos: json(pages.apropos) }) } });
  return reglagesAdmin(ctx);
}
