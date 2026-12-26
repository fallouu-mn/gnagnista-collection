import {
  detailTaille, lienWhatsApp, messageCommande, montrerADeux, NouvelleCommandeSchema, optionPaiement, type PanierCorrige, prixActif, type ProduitAdmin, type ProduitCarte, promoActive,
  reference, total, VIDEOS_EN_LIGNE_MAX, videosMontrees,
} from '@gnagnista/shared';
import { versCarte, versDetail } from '@gnagnista/shared/exemples';
import type { ApiBoutique } from '../boutique';
import { ErreurAffichable } from '../transport';
import { attendre as attendreEtat, type CommandeGardee, ecrire, type Etat, introuvable, lire, nouvelId, retirerStock, trouverVariante, version } from './magasin';
import { noterVersion, prendreRang } from '../version';

/** Comme le serveur, qui donne son numéro avec chaque lecture. */
const attendre: typeof attendreEtat = async (action) => {
  const [rang, numero] = [prendreRang(), version()];
  const lu = await attendreEtat(action);
  noterVersion(numero, rang);
  return lu;
};

const PAR_PAGE = 24;
const sansAccent = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const enLigne = (e: Readonly<Etat>) => e.produits.filter((p) => p.statut === 'EN_LIGNE');
const enStock = (p: ProduitAdmin) => p.variantes.some((v) => v.stock > 0);
/** Sans aucune pièce, un article passe après tous les autres. */
const finiEnDernier = (a: ProduitCarte, b: ProduitCarte) => Number(a.stockTotal <= 0) - Number(b.stockTotal <= 0);
const dates = (p: ProduitAdmin) => ({
  prix: p.prix, prixPromo: p.prixPromo, promoDebut: p.promoDebut ? new Date(p.promoDebut) : null, promoFin: p.promoFin ? new Date(p.promoFin) : null,
});

function verifierPanier(e: Readonly<Etat>, lignes: { varianteId: string; quantite: number }[]): { panier: PanierCorrige; manque: PanierCorrige['lignes'] } {
  const corrigees = lignes.flatMap(({ varianteId, quantite }) => {
    const t = trouverVariante(e, varianteId);
    if (!t || t.produit.statut !== 'EN_LIGNE') return [];
    const { produit: p, variante: v } = t;
    return [{
      varianteId, slug: p.slug, nom: p.nom, taille: v.taille, couleur: v.couleur, photo: p.medias[0]?.url ?? null, prixUnitaire: prixActif(dates(p)),
      promo: promoActive(dates(p)), quantite: Math.min(quantite, v.stock), stock: v.stock, voulue: quantite,
    }];
  });
  const propres = corrigees.map(({ voulue: _voulue, ...l }) => l);
  return { panier: { lignes: propres, total: total(propres) }, manque: propres.filter((_, i) => corrigees[i]!.voulue > corrigees[i]!.stock) };
}

function lienCommande(e: Readonly<Etat>, c: CommandeGardee, paye: boolean): string {
  return lienWhatsApp(e.reglages.numeroWhatsapp, messageCommande({
    reference: c.reference, prenom: c.prenom ?? '', telephone: c.telephone, payePar: paye ? c.paiement : null,
    livraison: c.mode === 'RETRAIT' ? { mode: 'RETRAIT', ville: e.reglages.apropos.ville } : { mode: 'LIVRAISON', quartier: c.quartier ?? '' },
    lignes: c.lignes.map((l) => ({ ...l, url: `${location.origin}/produit/${trouverVariante(e, l.varianteId)?.produit.slug ?? ''}` })),
  }));
}

const option = (e: Readonly<Etat>, c: CommandeGardee) => (c.paiement
  ? optionPaiement(c.paiement, c.total, { beneficiaire: e.reglages.beneficiaire, numero: e.reglages.numeroPaiement, lienWave: e.reglages.lienWave })
  : null);

function parJeton<E extends Readonly<Etat>>(e: E, ref: string, jeton: string): E['commandes'][number] {
  const c = e.commandes.find((x) => x.reference === ref && x.jeton === jeton);
  if (!c) throw introuvable('Cette commande n’existe pas.');
  return c;
}

export const boutiqueExemple: ApiBoutique = {
  produits: (f = {}) => attendre(() => {
    const e = lire();
    const seuil = e.reglages.seuilStock;
    const mot = sansAccent(f.q?.trim() ?? '');
    const trouves = enLigne(e)
      .map((p) => ({ p, carte: versCarte(p, e.categories, seuil) }))
      .filter(({ p, carte }) => (!mot || sansAccent(`${p.nom} ${carte.categorie.nom} ${p.description} ${p.variantes.map((v) => v.couleur).join(' ')}`).includes(mot))
        && (!f.categorie || carte.categorie.slug === f.categorie)
        && (!f.taille || p.variantes.some((v) => v.taille === f.taille && v.stock > 0))
        && (!f.couleur || p.variantes.some((v) => v.couleur === f.couleur))
        && (f.prixMin === undefined || carte.prixActif >= f.prixMin)
        && (f.prixMax === undefined || carte.prixActif <= f.prixMax)
        && (!f.promo || carte.pourcentage > 0));
    const recent = (a: ProduitAdmin, b: ProduitAdmin) => (b.publieLe ?? '').localeCompare(a.publieLe ?? '');
    trouves.sort((a, b) => {
      const fini = finiEnDernier(a.carte, b.carte);
      if (fini) return fini;
      if (f.tri === 'prix') return a.carte.prixActif - b.carte.prixActif || recent(a.p, b.p);
      if (f.tri === '-prix') return b.carte.prixActif - a.carte.prixActif || recent(a.p, b.p);
      if (f.tri === 'nouveautes') return recent(a.p, b.p);
      return Number(b.carte.pourcentage > 0) - Number(a.carte.pourcentage > 0) || recent(a.p, b.p);
    });
    const pages = Math.max(1, Math.ceil(trouves.length / PAR_PAGE));
    const page = Math.min(Math.max(1, f.page ?? 1), pages);
    return { produits: trouves.slice((page - 1) * PAR_PAGE, page * PAR_PAGE).map((t) => t.carte), total: trouves.length, page, pages };
  }),

  produit: (slug) => attendre(() => {
    const e = lire();
    const p = enLigne(e).find((x) => x.slug === slug);
    if (!p) throw introuvable('Cet article n’est plus en vente.');
    const detail = (parmi: ProduitAdmin[]) => versDetail(p, parmi, e.categories, e.reglages.seuilStock);
    const tous = enLigne(e);
    return {
      ...detail(tous), tenue: detail(tous).tenue.sort(finiEnDernier),
      proches: [...detail(tous.filter(enStock)).proches, ...detail(tous.filter((x) => !enStock(x))).proches].slice(0, 4),
    };
  }),

  categories: () => attendre(() => {
    const e = lire();
    return e.categories.filter((c) => c.visible).map((c) => {
      const siens = enLigne(e).filter((p) => p.categorieId === c.id);
      return { id: c.id, nom: c.nom, slug: c.slug, image: c.image, nombre: siens.length };
    });
  }),

  reglages: () => attendre(() => {
    const e = lire();
    const r = e.reglages;
    const { videos, phrases } = r.accueil;
    return {
      whatsapp: r.numeroWhatsapp, reseaux: { tiktok: r.tiktok, snapchat: r.snapchat },
      retrait: r.apropos.retrait && r.apropos.ville ? { ville: r.apropos.ville } : null, accueil: { videos: videosMontrees(videos, (slug) => enLigne(e).some((p) => p.slug === slug)), phrases }, apropos: r.apropos,
    };
  }),

  aDeux: () => attendre(() => {
    const e = lire();
    return montrerADeux(e.reglages.accueil.aDeux, enLigne(e).map((p) => versCarte(p, e.categories, e.reglages.seuilStock)));
  }),

  avis: () => attendre(() => lire().avis.filter((a) => a.publie).map(({ id, nom, message }) => ({ id, nom, message }))),

  videos: () => attendre(() => {
    const e = lire();
    const tous = enLigne(e);
    return {
      videos: e.videos.filter((v) => v.publiee && v.prete && !v.supprimee).sort((a, b) => (b.publieeLe ?? '').localeCompare(a.publieeLe ?? '')).slice(0, VIDEOS_EN_LIGNE_MAX).map((v) => ({
        id: v.id, titre: v.titre, affiche: v.affiche, url: v.url, largeur: v.largeur, hauteur: v.hauteur, sonore: v.sonore,
        articles: v.articles.flatMap((id) => { const p = tous.find((x) => x.id === id); return p ? [versCarte(p, e.categories, e.reglages.seuilStock)] : []; }),
      })),
      economie: e.economie ?? false,
    };
  }),
  vueVideo: (id) => { ecrire((e) => { const v = e.videos.find((x) => x.id === id); if (v) v.vues += 1; }); },

  version: () => attendre(() => undefined),

  creerCommande: (corps) => attendre(() => ecrire((e) => {
    const lu = NouvelleCommandeSchema.safeParse(corps);
    if (!lu.success) {
      const champs = Object.fromEntries(lu.error.issues.map((i) => [i.path.join('.'), i.message]).reverse());
      throw new ErreurAffichable('Vérifiez les champs signalés.', 'CHAMPS_INVALIDES', 400, champs);
    }
    const c = lu.data;
    const { panier, manque } = verifierPanier(e, c.lignes);
    const parti = manque[0];
    if (parti) {
      const texte = parti.stock === 0 ? `${parti.nom} n’est plus disponible en ${detailTaille(parti.taille)}.`
        : `Il ne reste ${parti.stock === 1 ? 'qu’une pièce' : `que ${parti.stock} pièces`} de ${parti.nom} en ${detailTaille(parti.taille)}.`;
      throw new ErreurAffichable(texte, 'STOCK_INSUFFISANT', 409, {}, panier);
    }
    if (panier.lignes.length !== c.lignes.length || panier.total !== c.totalVu) {
      throw new ErreurAffichable('Votre panier a changé. Vérifiez le nouveau total.', 'PANIER_CHANGE', 409, {}, panier);
    }
    const commande: CommandeGardee = {
      id: nouvelId(), reference: reference(e.prochainNumero++), jeton: nouvelId(), prenom: c.prenom, telephone: c.telephone, mode: c.mode,
      quartier: c.mode === 'LIVRAISON' ? c.quartier : null, paiement: c.paiement, statut: c.paiement ? 'PAIEMENT_ATTENDU' : 'NOUVELLE',
      envoiConfirme: false, total: panier.total, creeLe: new Date().toISOString(), retire: {},
      lignes: panier.lignes.map(({ varianteId, nom, taille, couleur, promo, prixUnitaire, quantite, photo }) => ({ id: nouvelId(), varianteId, nom, taille, couleur, promo, prixUnitaire, quantite, photo })),
    };
    e.commandes.unshift(commande);
    return {
      reference: commande.reference, jeton: commande.jeton, total: commande.total,
      whatsappUrl: commande.paiement ? null : lienCommande(e, commande, false), paiement: option(e, commande),
    };
  })),

  commande: (ref, jeton) => attendre(() => {
    const e = lire();
    const c = parJeton(e, ref, jeton);
    return { reference: c.reference, statut: c.statut, total: c.total, paiement: option(e, c) };
  }),

  capture: (ref, jeton) => attendre(() => ecrire((e) => {
    const c = parJeton(e, ref, jeton);
    if (c.statut === 'PAIEMENT_ATTENDU') {
      retirerStock(e, c, true);
      c.statut = 'A_VERIFIER';
    } else if (c.statut !== 'A_VERIFIER') {
      throw new ErreurAffichable('Cette commande n’attend plus de paiement.', 'PASSAGE_REFUSE', 409);
    }
    return { whatsappUrl: lienCommande(e, c, true) };
  })),

  confirmerEnvoi: (ref, jeton) => attendre(() => ecrire((e) => {
    const c = parJeton(e, ref, jeton);
    if (c.statut === 'PAIEMENT_ATTENDU') throw new ErreurAffichable('Cette commande attend encore son paiement.', 'PASSAGE_REFUSE', 409);
    c.envoiConfirme = true;
  })),

  abandonner: (ref, jeton) => attendre(() => ecrire((e) => {
    const c = parJeton(e, ref, jeton);
    if (c.statut !== 'PAIEMENT_ATTENDU') throw new ErreurAffichable('Cette commande ne peut plus être annulée ici.', 'PASSAGE_REFUSE', 409);
    c.statut = 'ANNULEE';
  })),

  evenements: () => {},
};
