import type {
  Alerte, AvisAdmin, CategorieAdmin, CommandeAdmin, Connexion, EnvoiVideo, LectureAlertes, ModifAvis, ModifCategorie, ModifProduit, ModifReglages, ModifVideo, NouveauProduit,
  NouvelAvis, PeriodeVentes, ProduitAdmin, Promo, ReglagesAdmin, SignatureEnvoi, Statistiques, Statut, StatutProduit, VenteNotee, Ventes, VideoAdmin, VisiteuseDetail, VisiteuseResume,
} from '@gnagnista/shared';
import { adminExemple } from './exemple/admin';
import { parametres, requete } from './transport';

export interface FiltresVisiteuses { jour?: string; provenance?: string; panierSansCommande?: boolean }

/** Tout ce que l'espace vendeuse peut demander. À importer depuis src/admin seulement. */
export interface ApiAdmin {
  connexion(c: Connexion): Promise<{ email: string }>;
  deconnexion(): Promise<void>;
  /** Erreur 401 sans session. */
  moi(): Promise<{ email: string }>;

  produits(): Promise<ProduitAdmin[]>;
  produit(id: string): Promise<ProduitAdmin>;
  creerProduit(p: NouveauProduit): Promise<ProduitAdmin>;
  modifierProduit(id: string, p: ModifProduit): Promise<ProduitAdmin>;
  /** Met à la corbeille pour 30 jours. */
  supprimerProduit(id: string): Promise<void>;
  restaurerProduit(id: string, statut?: Exclude<StatutProduit, 'ARCHIVE'>): Promise<ProduitAdmin>;
  dupliquerProduit(id: string): Promise<ProduitAdmin>;
  ventes(periode: PeriodeVentes): Promise<Ventes>;
  /** « Vendu » hors du site : une pièce en moins, et une vente au prix du moment. */
  noterVente(varianteId: string): Promise<VenteNotee>;
  /** La vente disparaît et la pièce revient. */
  annulerVente(id: string): Promise<void>;
  mettreEnPromo(p: Promo): Promise<ProduitAdmin[]>;

  categories(): Promise<CategorieAdmin[]>;
  creerCategorie(nom: string): Promise<CategorieAdmin>;
  modifierCategorie(id: string, c: ModifCategorie): Promise<CategorieAdmin>;
  /** Sans `vers`, une catégorie pleine répond 409 avec `nombre`. */
  supprimerCategorie(id: string, vers?: string): Promise<void>;
  ordonnerCategories(ids: string[]): Promise<void>;

  commandes(filtres?: { statut?: Statut; q?: string }): Promise<CommandeAdmin[]>;
  commande(id: string): Promise<CommandeAdmin>;
  changerStatut(id: string, statut: Statut): Promise<CommandeAdmin>;
  /** Pour toujours. Erreur 409 tant que la commande n'est ni livrée ni annulée. */
  effacerCliente(id: string): Promise<CommandeAdmin>;

  reglages(): Promise<ReglagesAdmin>;
  modifierReglages(r: ModifReglages): Promise<ReglagesAdmin>;
  avis(): Promise<AvisAdmin[]>;
  creerAvis(a: NouvelAvis): Promise<AvisAdmin>;
  modifierAvis(id: string, a: ModifAvis): Promise<AvisAdmin>;
  supprimerAvis(id: string): Promise<void>;
  signerEnvoi(): Promise<SignatureEnvoi>;

  /** Seulement les vidéos arrivées en entier. */
  videos(): Promise<VideoAdmin[]>;
  /** De quoi envoyer une vidéo droit à Cloudinary. `id` : reprendre un envoi commencé. */
  preparerVideo(id?: string): Promise<EnvoiVideo>;
  /** L'envoi est fini : le serveur vérifie la durée. Erreur 400 si elle est trop longue, 409 si elle n'est pas arrivée. */
  videoRecue(id: string): Promise<VideoAdmin>;
  modifierVideo(id: string, v: ModifVideo): Promise<VideoAdmin>;
  supprimerVideo(id: string): Promise<void>;
  restaurerVideo(id: string): Promise<VideoAdmin>;

  alertes(): Promise<Alerte[]>;
  lireAlertes(l: LectureAlertes): Promise<void>;
  statistiques(jours: 1 | 7 | 30): Promise<Statistiques>;
  visiteuses(filtres?: FiltresVisiteuses): Promise<VisiteuseResume[]>;
  visiteuse(id: string): Promise<VisiteuseDetail>;
}

const e = encodeURIComponent;
const lire = <T>(chemin: string) => requete<T>(`/admin${chemin}`);
const poster = <T>(chemin: string, corps: unknown = {}) => requete<T>(`/admin${chemin}`, { methode: 'POST', corps });
const corriger = <T>(chemin: string, corps: unknown) => requete<T>(`/admin${chemin}`, { methode: 'PATCH', corps });
const effacer = async (chemin: string) => { await requete(`/admin${chemin}`, { methode: 'DELETE' }); };

const adminServeur: ApiAdmin = {
  connexion: (c) => poster('/login', c),
  deconnexion: async () => { await poster('/logout'); },
  moi: () => lire('/moi'),

  produits: async () => (await lire<{ produits: ProduitAdmin[] }>('/products')).produits,
  produit: (id) => lire(`/products/${e(id)}`),
  creerProduit: (p) => poster('/products', p),
  modifierProduit: (id, p) => corriger(`/products/${e(id)}`, p),
  supprimerProduit: (id) => effacer(`/products/${e(id)}`),
  restaurerProduit: (id, statut) => poster(`/products/${e(id)}/restaurer`, { statut }),
  dupliquerProduit: (id) => poster(`/products/${e(id)}/dupliquer`),
  ventes: (periode) => lire(`/ventes${parametres({ periode })}`),
  noterVente: (id) => poster(`/variants/${e(id)}/vendu`),
  annulerVente: (id) => effacer(`/ventes/${e(id)}`),
  mettreEnPromo: async (p) => (await poster<{ produits: ProduitAdmin[] }>('/promos', p)).produits,

  categories: async () => (await lire<{ categories: CategorieAdmin[] }>('/categories')).categories,
  creerCategorie: (nom) => poster('/categories', { nom }),
  modifierCategorie: (id, c) => corriger(`/categories/${e(id)}`, c),
  supprimerCategorie: (id, vers) => effacer(`/categories/${e(id)}${parametres({ vers })}`),
  ordonnerCategories: async (ids) => { await poster('/categories/ordre', { ids }); },

  commandes: async (filtres = {}) => (await lire<{ commandes: CommandeAdmin[] }>(`/orders${parametres(filtres)}`)).commandes,
  commande: (id) => lire(`/orders/${e(id)}`),
  changerStatut: (id, statut) => poster(`/orders/${e(id)}/statut`, { statut }),
  effacerCliente: (id) => poster(`/orders/${e(id)}/effacer-cliente`),

  reglages: () => lire('/settings'),
  modifierReglages: (r) => corriger('/settings', r),
  avis: async () => (await lire<{ avis: AvisAdmin[] }>('/testimonials')).avis,
  creerAvis: (a) => poster('/testimonials', a),
  modifierAvis: (id, a) => corriger(`/testimonials/${e(id)}`, a),
  supprimerAvis: (id) => effacer(`/testimonials/${e(id)}`),
  signerEnvoi: () => poster('/uploads/sign'),

  videos: async () => (await lire<{ videos: VideoAdmin[] }>('/videos')).videos,
  preparerVideo: (id) => poster('/videos/envoi', { id }),
  videoRecue: (id) => poster(`/videos/${e(id)}/recue`),
  modifierVideo: (id, v) => corriger(`/videos/${e(id)}`, v),
  supprimerVideo: (id) => effacer(`/videos/${e(id)}`),
  restaurerVideo: (id) => poster(`/videos/${e(id)}/restaurer`),

  alertes: async () => (await lire<{ alertes: Alerte[] }>('/notifications')).alertes,
  lireAlertes: async (l) => { await poster('/notifications/read', l); },
  statistiques: (jours) => lire(`/stats${parametres({ jours })}`),
  visiteuses: async (filtres = {}) => (await lire<{ visiteuses: VisiteuseResume[] }>(`/visitors${parametres(filtres)}`)).visiteuses,
  visiteuse: (id) => lire(`/visitors/${e(id)}`),
};

export const admin: ApiAdmin = import.meta.env.VITE_MOCK === '1' ? adminExemple : adminServeur;
