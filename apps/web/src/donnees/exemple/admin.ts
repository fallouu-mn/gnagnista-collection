import {
  type Alerte, avisPubliable, bornesVentes, type CategorieAdmin, compterVentes, ConnexionSchema, detailTaille, erreurFin, finDeJournee, type ModifProduit, NouveauProduitSchema, PASSAGES,
  prixActif, prixReduit, type ProduitAdmin, promoActive, refusDuree, REGLAGES_PROTEGES, STATUTS_TERMINES, STATUTS_VENDUS, type VideoAdmin, VIDEOS_EN_LIGNE_MAX, type VisiteuseDetail,
} from '@gnagnista/shared';
import type { ApiAdmin } from '../admin';
import { ErreurAffichable } from '../transport';
import { attendre, type CommandeGardee, ecrire, type Etat, introuvable, lire, nouvelId, rendreStock, retirerStock, trouverVariante, type VideoGardee } from './magasin';
import { fichiersEnvoyes } from './envois';

const JOUR = 86_400_000;
const refus = (message: string, champs: Record<string, string> = {}) => new ErreurAffichable(message, 'CHAMPS_INVALIDES', 400, champs);

/** Dans les exemples, tout mot de passe est accepté, sauf « faux » : pratique pour voir l'erreur. */
const motDePasseFaux = (m: string | undefined) => !m || m === 'faux';

function session(): Readonly<Etat> {
  const e = lire();
  if (!e.connectee) throw new ErreurAffichable('Connectez-vous pour continuer.', 'NON_CONNECTEE', 401);
  return e;
}
const voir = <T>(action: (e: Readonly<Etat>) => T) => attendre(() => action(session()));
const changer = <T>(action: (e: Etat) => T) => attendre(() => { session(); return ecrire(action); });

function trouver<T extends { id: string }>(liste: readonly T[], id: string, message: string): T {
  const x = liste.find((y) => y.id === id);
  if (!x) throw introuvable(message);
  return x;
}
const produitDe = (e: Readonly<Etat>, id: string) => trouver(e.produits, id, 'Cet article n’existe plus.');
const commandeDe = (e: Readonly<Etat>, id: string) => trouver(e.commandes, id, 'Cette commande n’existe pas.');

function slugLibre(nom: string, pris: string[]): string {
  const base = nom.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'article';
  let slug = base;
  for (let n = 2; pris.includes(slug); n++) slug = `${base}-${n}`;
  return slug;
}

/** Un identifiant qui commence par « / » ou « blob: » est une adresse ; sinon, une image Cloudinary. */
const adresse = (id: string) => (/^(\/|blob:|data:)/.test(id) ? id : `https://res.cloudinary.com/demo/image/upload/${id}`);

const promoFinie = (p: ProduitAdmin) => !!p.promoFin && Date.parse(p.promoFin) < Date.now();

/** Comme le serveur : la date est demandée quand la fiche change, pas pour un geste rapide. */
function verifierPromo(p: ProduitAdmin, m: ModifProduit): void {
  const corrigee = Object.entries(m).some(([cle, v]) => v !== undefined && !['statut', 'variantes', 'categorieId'].includes(cle));
  if (!corrigee) return;
  if (m.prixPromo === undefined && m.promoFin === undefined && promoFinie(p)) p.prixPromo = null;
  const prixPromo = m.prixPromo === undefined ? p.prixPromo : m.prixPromo;
  const erreur = prixPromo !== null && erreurFin(m.promoFin === undefined ? p.promoFin?.slice(0, 10) : m.promoFin);
  if (erreur) throw refus(erreur, { promoFin: erreur });
}

function appliquer(e: Readonly<Etat>, p: ProduitAdmin, m: ModifProduit): void {
  const { medias, variantes, promoFin, statut, ...simples } = m;
  if (m.categorieId) trouver(e.categories, m.categorieId, 'Cette catégorie n’existe plus.');
  verifierPromo(p, m);
  Object.assign(p, Object.fromEntries(Object.entries(simples).filter(([, v]) => v !== undefined)));
  if (p.prixPromo !== null && p.prixPromo >= p.prix) throw refus('Vérifiez les champs signalés.', { prixPromo: 'Le prix promo doit être plus bas que le prix normal.' });
  if (promoFin !== undefined) p.promoFin = promoFin && finDeJournee(promoFin).toISOString();
  if (p.prixPromo === null) p.promoFin = null;
  if (medias) p.medias = medias.map((x) => ({ ...x, id: nouvelId(), url: adresse(x.cloudinaryId) }));
  if (variantes) {
    p.variantes = variantes.map((v) => {
      const { taille, couleur, codeCouleur } = v;
      if (v.id === undefined) return { id: nouvelId(), taille, couleur, codeCouleur, stock: v.stock };
      const { id, changement } = v;
      const avant = p.variantes.find((x) => x.id === id);
      if (!avant) throw refus('Une taille n’existe plus. Rechargez la fiche.', { variantes: 'Une taille n’existe plus. Rechargez la fiche.' });
      if (avant.stock + changement < 0) throw new ErreurAffichable(`Il reste ${avant.stock} pièce${avant.stock > 1 ? 's' : ''} en ${detailTaille(taille)}. Rechargez la fiche.`, 'STOCK_INSUFFISANT', 409);
      return { id, taille, couleur, codeCouleur, stock: avant.stock + changement };
    });
  }
  if (statut) {
    if (statut === 'EN_LIGNE' && !p.medias.some((x) => x.type === 'PHOTO')) throw refus('Ajoutez au moins une photo avant de publier.', { medias: 'Ajoutez au moins une photo.' });
    if (statut === 'EN_LIGNE' && p.variantes.length === 0) throw refus('Ajoutez au moins une taille avant de publier.', { variantes: 'Ajoutez au moins une taille.' });
    p.statut = statut;
    p.archiveLe = null;
    if (statut === 'EN_LIGNE') p.publieLe ??= new Date().toISOString();
  }
}

const avecNombre = (e: Readonly<Etat>, c: Etat['categories'][number]): CategorieAdmin => ({
  ...c, nombre: e.produits.filter((p) => p.categorieId === c.id && p.statut !== 'ARCHIVE').length,
});
const publique = ({ jeton: _jeton, retire: _retire, confirmeeLe: _confirmeeLe, ...c }: CommandeGardee) => c;

function alertesDe(e: Readonly<Etat>): Alerte[] {
  const alerte = (a: Omit<Alerte, 'lue' | 'commandeId' | 'produitId'> & Partial<Alerte>): Alerte => ({ commandeId: null, produitId: null, ...a, lue: e.alertesLues.includes(a.id) });
  const maintenant = new Date().toISOString();
  const visibles = e.produits.filter((p) => p.statut === 'EN_LIGNE');
  return [
    ...e.commandes.filter((c) => c.statut === 'NOUVELLE' || c.statut === 'A_VERIFIER').map((c) => alerte({
      id: `${c.statut}:${c.id}`, type: c.statut === 'NOUVELLE' ? 'COMMANDE' : 'PAIEMENT_A_VERIFIER', commandeId: c.id, creeLe: c.creeLe,
      message: c.statut === 'NOUVELLE' ? `Nouvelle commande ${c.reference}` : `Paiement à vérifier : ${c.reference}`,
    })),
    ...visibles.flatMap((p) => p.variantes.filter((v) => v.stock <= e.reglages.seuilStock).map((v) => alerte({
      id: `stock:${v.id}:${v.stock}`, type: v.stock ? 'STOCK_BAS' : 'EPUISE', produitId: p.id, creeLe: maintenant,
      message: `${v.stock > 1 ? `Plus que ${v.stock}` : v.stock ? 'Dernière pièce' : 'Épuisé'} : ${p.nom}, ${detailTaille(v.taille)}`,
    }))),
    ...visibles.filter((p) => p.prixPromo && p.promoFin && Date.parse(p.promoFin) > Date.now() && Date.parse(p.promoFin) - Date.now() < JOUR).map((p) => alerte({
      id: `promo:${p.id}:${p.promoFin}`, type: 'PROMO_BIENTOT_FINIE', produitId: p.id, creeLe: maintenant, message: `Promo bientôt finie : ${p.nom}`,
    })),
  ];
}

/** Chiffres de visite inventés, repris de la maquette. */
const VISITES = [31, 44, 38, 52, 47, 63, 58];

function visiteusesExemple(e: Readonly<Etat>): VisiteuseDetail[] {
  const ilYA = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
  const robe = { nom: 'Robe Awa léopard', slug: 'robe-awa-leopard' };
  const ev = (action: string, minutes: number, detail: string | null = null, produit: typeof robe | null = null, commande: { id: string; reference: string } | null = null) => ({
    action, date: ilYA(minutes), detail, produit, commande: e.commandes.some((c) => c.id === commande?.id && c.prenom === null) ? null : commande,
  });
  return [
    { id: 'vis-128', numero: 128, provenance: 'TikTok', appareil: 'telephone', derniere: ilYA(115), panierSansCommande: false, evenements: [
      ev('PAGE', 121, 'Accueil'), ev('RECHERCHE', 120, 'robe'), ev('PRODUIT_VU', 119, null, robe), ev('PANIER_AJOUT', 118, 'Taille M', robe),
      ev('WHATSAPP_OUVERT', 115, null, null, { id: 'cmd-GNA-0041', reference: 'GNA-0041' }),
    ] },
    { id: 'vis-127', numero: 127, provenance: 'Snapchat', appareil: 'telephone', derniere: ilYA(200), panierSansCommande: true, evenements: [
      ev('PAGE', 206, 'Promos'), ev('PRODUIT_VU', 204, null, robe), ev('PANIER_AJOUT', 200, 'Taille S', robe),
    ] },
    { id: 'vis-126', numero: 126, provenance: 'direct', appareil: 'ordinateur', derniere: ilYA(330), panierSansCommande: false, evenements: [ev('PAGE', 330, 'Accueil')] },
  ];
}

const videoDe = (e: Readonly<Etat>, id: string) => trouver(e.videos.filter((v) => !v.supprimee), id, 'Cette vidéo n’existe plus.');
const enAdmin = ({ largeur: _l, hauteur: _h, sonore: _s, arrivee: _a, supprimee: _x, ...v }: VideoGardee): VideoAdmin => v;
function verifierPlace(e: Readonly<Etat>): void {
  if (e.videos.filter((v) => v.publiee && !v.supprimee).length >= VIDEOS_EN_LIGNE_MAX) throw new ErreurAffichable(`Vous avez déjà ${VIDEOS_EN_LIGNE_MAX} vidéos en ligne. Masquez-en une ancienne, puis publiez celle-ci.`, 'TROP_DE_VIDEOS', 409);
}

export const adminExemple: ApiAdmin = {
  connexion: (c) => attendre(() => {
    const lu = ConnexionSchema.safeParse(c);
    if (!lu.success) throw refus('Vérifiez les champs signalés.', Object.fromEntries(lu.error.issues.map((i) => [i.path.join('.'), i.message])));
    if (motDePasseFaux(lu.data.motDePasse)) throw new ErreurAffichable('E-mail ou mot de passe incorrect.', 'CONNEXION_REFUSEE', 401);
    ecrire((e) => { e.connectee = lu.data.email; });
    return { email: lu.data.email };
  }),
  deconnexion: () => attendre(() => ecrire((e) => { e.connectee = null; })),
  moi: () => voir((e) => ({ email: e.connectee! })),

  produits: () => voir((e) => e.produits),
  produit: (id) => voir((e) => produitDe(e, id)),
  creerProduit: (saisie) => changer((e) => {
    const lu = NouveauProduitSchema.safeParse(saisie);
    if (!lu.success) throw refus('Vérifiez les champs signalés.', Object.fromEntries(lu.error.issues.map((i) => [i.path.join('.'), i.message]).reverse()));
    const p: ProduitAdmin = {
      id: nouvelId(), nom: lu.data.nom, slug: slugLibre(lu.data.nom, e.produits.map((x) => x.slug)), description: '', matiere: null, categorieId: lu.data.categorieId,
      prix: lu.data.prix, prixPromo: null, promoDebut: null, promoFin: null, statut: 'BROUILLON', archiveLe: null, misEnAvant: false, publieLe: null,
      medias: [], variantes: [], lies: [],
    };
    appliquer(e, p, lu.data);
    e.produits.unshift(p);
    return p;
  }),
  modifierProduit: (id, m) => changer((e) => { const p = produitDe(e, id); appliquer(e, p, m); return p; }),
  supprimerProduit: (id) => changer((e) => { const p = produitDe(e, id); p.statut = 'ARCHIVE'; p.archiveLe = new Date().toISOString(); }),
  restaurerProduit: (id, statut = 'MASQUE') => changer((e) => { const p = produitDe(e, id); p.statut = statut; p.archiveLe = null; return p; }),
  dupliquerProduit: (id) => changer((e) => {
    const p = produitDe(e, id);
    const nom = `${p.nom} (copie)`;
    const copie: ProduitAdmin = {
      ...structuredClone(p), id: nouvelId(), nom, slug: slugLibre(nom, e.produits.map((x) => x.slug)), statut: 'BROUILLON', archiveLe: null, publieLe: null,
      variantes: p.variantes.map((v) => ({ ...v, id: nouvelId(), stock: 0 })),
      ...((!p.promoFin || promoFinie(p)) && { prixPromo: null, promoDebut: null, promoFin: null }),
    };
    e.produits.unshift(copie);
    return copie;
  }),
  ventes: (periode) => voir((e) => {
    const { debut, fin } = bornesVentes(periode);
    const dans = (d: string | null | undefined) => !!d && Date.parse(d) >= debut.getTime() && Date.parse(d) < fin.getTime();
    return compterVentes(
      periode,
      e.commandes.filter((c) => STATUTS_VENDUS.some((s) => s === c.statut) && dans(c.confirmeeLe))
        .map((c) => ({ paiement: c.paiement, lignes: c.lignes.map((l) => ({ ...l, produitId: trouverVariante(e, l.varianteId)?.produit.id ?? null })) })),
      e.ventes.filter((v) => dans(v.creeLe)).map(({ varianteId: _varianteId, ...v }) => v),
    );
  }),
  noterVente: (varianteId) => changer((e) => {
    const { produit: p, variante: v } = trouverVariante(e, varianteId) ?? {};
    if (!p || !v) throw introuvable('Cette taille n’existe plus.');
    if (v.stock < 1) throw new ErreurAffichable('Il n’y a plus de pièce dans cette taille.', 'STOCK_INSUFFISANT', 409);
    v.stock -= 1;
    const prix = { prix: p.prix, prixPromo: p.prixPromo, promoDebut: p.promoDebut ? new Date(p.promoDebut) : null, promoFin: p.promoFin ? new Date(p.promoFin) : null };
    const vente = { id: nouvelId(), produitId: p.id, varianteId, nom: p.nom, taille: v.taille, couleur: v.couleur, promo: promoActive(prix), prixUnitaire: prixActif(prix), creeLe: new Date().toISOString() };
    e.ventes.unshift(vente);
    return { venteId: vente.id, prixUnitaire: vente.prixUnitaire, stock: v.stock };
  }),
  annulerVente: (id) => changer((e) => {
    const vente = trouver(e.ventes, id, 'Cette vente est déjà annulée.');
    e.ventes = e.ventes.filter((x) => x.id !== id);
    const v = trouverVariante(e, vente.varianteId)?.variante;
    if (v) v.stock += 1;
  }),
  mettreEnPromo: (promo) => changer((e) => promo.produits.map((id) => {
    const erreur = erreurFin(promo.fin);
    if (erreur) throw refus(erreur, { fin: erreur });
    const p = produitDe(e, id);
    p.prixPromo = 'prixPromo' in promo ? promo.prixPromo : prixReduit(p.prix, promo.pourcentage);
    if (p.prixPromo >= p.prix) throw refus('Le prix promo doit être plus bas que le prix normal.', { prixPromo: `Trop élevé pour ${p.nom}.` });
    p.promoDebut = null;
    p.promoFin = finDeJournee(promo.fin).toISOString();
    return p;
  })),

  categories: () => voir((e) => e.categories.map((c) => avecNombre(e, c))),
  creerCategorie: (saisie) => changer((e) => {
    const nom = saisie.trim();
    if (!nom) throw refus('Donnez un nom à la catégorie.', { nom: 'Donnez un nom à la catégorie.' });
    if (e.categories.some((c) => c.nom.toLowerCase() === nom.toLowerCase())) throw refus('Cette catégorie existe déjà.', { nom: 'Cette catégorie existe déjà.' });
    const c = { id: nouvelId(), nom, slug: slugLibre(nom, e.categories.map((x) => x.slug)), image: null, visible: true, guideTailles: null };
    e.categories.push(c);
    return avecNombre(e, c);
  }),
  modifierCategorie: (id, m) => changer((e) => {
    const c = trouver(e.categories, id, 'Cette catégorie n’existe plus.');
    if (m.nom !== undefined) c.nom = m.nom;
    if (m.visible !== undefined) c.visible = m.visible;
    if (m.guideTailles !== undefined) c.guideTailles = m.guideTailles;
    if (m.imageId !== undefined) c.image = m.imageId && adresse(m.imageId);
    return avecNombre(e, c);
  }),
  supprimerCategorie: (id, vers) => changer((e) => {
    trouver(e.categories, id, 'Cette catégorie n’existe plus.');
    if (e.categories.length === 1) throw new ErreurAffichable('Gardez au moins une catégorie.', 'DERNIERE_CATEGORIE', 409);
    const siens = e.produits.filter((p) => p.categorieId === id);
    if (vers) {
      trouver(e.categories.filter((c) => c.id !== id), vers, 'Choisissez une autre catégorie.');
      for (const p of siens) p.categorieId = vers;
    } else if (siens.length) {
      throw new ErreurAffichable('Choisissez où ranger les articles de cette catégorie.', 'CATEGORIE_PLEINE', 409, {}, undefined, siens.length);
    }
    e.categories = e.categories.filter((c) => c.id !== id);
  }),
  ordonnerCategories: (ids) => changer((e) => {
    const rang = (id: string) => (ids.includes(id) ? ids.indexOf(id) : ids.length);
    e.categories.sort((a, b) => rang(a.id) - rang(b.id));
  }),

  commandes: ({ statut, q } = {}) => voir((e) => {
    const mot = q?.trim().toLowerCase() ?? '';
    return e.commandes
      .filter((c) => (statut ? c.statut === statut : c.statut !== 'PAIEMENT_ATTENDU') && (!mot || `${c.reference} ${c.prenom ?? ''}`.toLowerCase().includes(mot)))
      .map(publique);
  }),
  commande: (id) => voir((e) => publique(commandeDe(e, id))),
  changerStatut: (id, statut) => changer((e) => {
    const c = commandeDe(e, id);
    const effet = PASSAGES[c.statut][statut];
    if (c.prenom === null) throw new ErreurAffichable('Les informations de cette cliente sont effacées : la commande reste fermée.', 'PASSAGE_REFUSE', 409);
    if (effet === undefined) throw new ErreurAffichable('Ce changement n’est pas possible.', 'PASSAGE_REFUSE', 409);
    if (effet === -1) retirerStock(e, c, false);
    if (effet === 1) rendreStock(e, c);
    if (statut === 'CONFIRMEE') c.confirmeeLe = new Date().toISOString();
    c.statut = statut;
    return publique(c);
  }),
  effacerCliente: (id) => changer((e) => {
    const c = commandeDe(e, id);
    if (!STATUTS_TERMINES.includes(c.statut)) throw new ErreurAffichable('Attendez que la commande soit livrée ou annulée : vous avez encore besoin de ces informations.', 'PASSAGE_REFUSE', 409);
    Object.assign(c, { prenom: null, telephone: null, quartier: null });
    for (const a of e.avis) if (a.commandeId === id) a.commandeId = null;
    return publique(c);
  }),

  reglages: () => voir((e) => e.reglages),
  modifierReglages: ({ motDePasse, accueil, ...r }) => changer((e) => {
    if (REGLAGES_PROTEGES.some((c) => r[c] !== undefined) && motDePasseFaux(motDePasse)) throw refus('Mot de passe incorrect.', { motDePasse: 'Mot de passe incorrect.' });
    Object.assign(e.reglages, Object.fromEntries(Object.entries(r).filter(([, v]) => v !== undefined)));
    if (accueil) e.reglages.accueil = { ...accueil, aDeux: accueil.aDeux ?? e.reglages.accueil.aDeux };
    return e.reglages;
  }),

  avis: () => voir((e) => e.avis),
  creerAvis: (a) => changer((e) => {
    const avis = { id: nouvelId(), commandeId: null, accord: false, publie: false, ...a };
    if (avis.publie && !avisPubliable(avis)) throw refus('Pour publier, il faut le texte de l’avis et l’accord de la cliente.');
    e.avis.unshift(avis);
    return avis;
  }),
  modifierAvis: (id, m) => changer((e) => {
    const a = trouver(e.avis, id, 'Cet avis n’existe plus.');
    Object.assign(a, Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined)));
    if (a.publie && !avisPubliable(a)) throw refus('Pour publier, il faut le texte de l’avis et l’accord de la cliente.');
    return a;
  }),
  supprimerAvis: (id) => changer((e) => { e.avis = e.avis.filter((a) => a.id !== id); }),
  signerEnvoi: () => voir(() => {
    throw new ErreurAffichable('L’envoi de photos demande le vrai serveur.', 'EXEMPLE', 501);
  }),

  videos: () => voir((e) => e.videos.filter((v) => v.arrivee !== false && !v.supprimee).sort((a, b) => b.creeLe.localeCompare(a.creeLe)).map(enAdmin)),
  preparerVideo: (id) => changer((e) => {
    const video: VideoGardee = id ? videoDe(e, id) : { id: nouvelId(), titre: '', affiche: '', url: '', duree: 0, prete: false, publiee: false, publieeLe: null, creeLe: new Date().toISOString(), articles: [], vues: 0, largeur: 720, hauteur: 1280, sonore: true, arrivee: false };
    if (!id) e.videos.unshift(video);
    return { id: video.id, cloudName: 'exemple', apiKey: 'exemple', timestamp: Math.floor(Date.now() / 1000), publicId: video.id, signature: 'exemple' };
  }),
  // Comme le vrai serveur : la durée est relue dans le fichier arrivé, pas demandée au téléphone.
  videoRecue: async (id) => {
    const fichier = await fichiersEnvoyes.ouvrir(id);
    return changer((e) => {
      const v = videoDe(e, id);
      const refusee = fichier.duree === null ? 'Ce fichier n’est pas une vidéo. Choisissez-en une dans votre galerie.' : refusDuree(fichier.duree);
      if (refusee) throw new ErreurAffichable(refusee, 'VIDEO_REFUSEE', 400);
      Object.assign(v, { ...fichier, arrivee: true, prete: true });
      return enAdmin(v);
    });
  },
  modifierVideo: (id, m) => changer((e) => {
    const v = videoDe(e, id);
    if (m.publiee && !v.publiee) verifierPlace(e);
    Object.assign(v, Object.fromEntries(Object.entries(m).filter(([, x]) => x !== undefined)));
    if (v.publiee) v.publieeLe ??= new Date().toISOString();
    return enAdmin(v);
  }),
  supprimerVideo: (id) => changer((e) => { videoDe(e, id).supprimee = true; }),
  restaurerVideo: (id) => changer((e) => {
    const v = trouver(e.videos, id, 'Cette vidéo est déjà effacée.');
    if (v.publiee && v.supprimee) verifierPlace(e);
    v.supprimee = false;
    return enAdmin(v);
  }),

  alertes: () => voir(alertesDe),
  lireAlertes: (l) => changer((e) => {
    const ids = 'toutes' in l ? alertesDe(e).map((a) => a.id) : l.ids;
    e.alertesLues = [...new Set([...e.alertesLues, ...ids])];
  }),
  statistiques: (jours) => voir((e) => {
    const parJour = Array.from({ length: jours }, (_, i) => ({
      jour: new Date(Date.now() - (jours - 1 - i) * JOUR).toISOString().slice(0, 10), visiteuses: VISITES.at((i - jours) % VISITES.length)!,
    }));
    const visiteuses = parJour.reduce((s, x) => s + x.visiteuses, 0);
    const part = (p: number) => Math.round(visiteuses * p);
    return {
      jours, visiteuses, precedentes: part(0.86), parJour,
      parcours: { produitVu: part(0.64), panier: part(0.21), whatsapp: part(0.09) },
      provenances: [{ nom: 'TikTok', visiteuses: part(0.52) }, { nom: 'Snapchat', visiteuses: part(0.24) }, { nom: 'WhatsApp', visiteuses: part(0.14) }, { nom: 'direct', visiteuses: part(0.1) }],
      produits: e.produits.filter((p) => p.statut === 'EN_LIGNE').slice(0, 5).map((p, i) => ({
        id: p.id, nom: p.nom, vues: part(0.4 / (i + 1)), ajouts: part(0.12 / (i + 1)), commandes: promoActive({ prix: p.prix, prixPromo: p.prixPromo }) ? 2 : 1,
      })),
    };
  }),
  visiteuses: (f = {}) => voir((e) => visiteusesExemple(e)
    .filter((v) => (!f.provenance || v.provenance === f.provenance) && (!f.panierSansCommande || v.panierSansCommande) && (!f.jour || v.derniere.startsWith(f.jour)))
    .map(({ evenements: _evenements, ...v }) => v)),
  visiteuse: (id) => voir((e) => trouver(visiteusesExemple(e), id, 'Cette visite a été effacée.')),
};
