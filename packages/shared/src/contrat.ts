/** Réponses de l'API, telles que docs/contrat-api.md les décrit. Les dates voyagent en ISO 8601. */
import type { Moyen, OptionPaiement } from './paiement';
import type { Statut } from './schemas';
import type { PeriodeVentes } from './ventes';

export type StatutProduit = 'BROUILLON' | 'EN_LIGNE' | 'MASQUE' | 'ARCHIVE';
export type ModeLivraison = 'LIVRAISON' | 'RETRAIT';

export interface ErreurContrat {
  erreur: { code: string; message: string; champs?: Record<string, string> };
}

// Boutique

export interface Photo { url: string; alt: string }

export interface ProduitCarte {
  id: string;
  nom: string;
  slug: string;
  categorie: { nom: string; slug: string };
  prix: number;
  prixActif: number;
  /** 0 hors promo. */
  pourcentage: number;
  promoFin: string | null;
  /** Les 2 premières. */
  photos: Photo[];
  stockTotal: number;
  seuil: number;
}

export interface Variante { id: string; taille: string; couleur: string; codeCouleur: string | null; stock: number }
export interface LigneGuide { taille: string; poitrine: string; hanches: string }

export interface ProduitDetail extends ProduitCarte {
  description: string;
  matiere: string | null;
  variantes: Variante[];
  guideTailles: LigneGuide[] | null;
  /** « Compléter la tenue » */
  tenue: ProduitCarte[];
  /** 4 au plus. */
  proches: ProduitCarte[];
}

export const TRIS = ['promos', 'nouveautes', 'prix', '-prix'] as const;
export type Tri = (typeof TRIS)[number];

export interface FiltresProduits {
  q?: string;
  categorie?: string;
  taille?: string;
  couleur?: string;
  prixMin?: number;
  prixMax?: number;
  promo?: boolean;
  tri?: Tri;
  page?: number;
}

export interface PageProduits { produits: ProduitCarte[]; total: number; page: number; pages: number }
export interface Categorie { id: string; nom: string; slug: string; image: string | null; nombre: number }

export interface Accueil { videos: { id: string; affiche: string; lien: string | null }[]; phrases: string[] }

/** Un champ vide ne s'affiche pas. */
export interface Apropos {
  photo: string | null;
  nom: string;
  titre: string;
  activite: string;
  diplome: string;
  histoire: string;
  /** "2026-12" */
  lancement: string;
  ville: string;
  zones: string;
  delai: string;
  fraisLivraison: string;
  retrait: string;
  echanges: string;
  horaires: string;
}

export interface Reglages {
  whatsapp: string;
  reseaux: { tiktok: string | null; snapchat: string | null };
  /** null : seulement la livraison. */
  retrait: { ville: string } | null;
  accueil: Accueil;
  apropos: Apropos;
}

export interface Avis { id: string; nom: string; message: string }

export interface CommandeCreee {
  reference: string;
  jeton: string;
  total: number;
  whatsappUrl: string | null;
  paiement: OptionPaiement | null;
}

export interface CommandeSuivie { reference: string; statut: Statut; total: number; paiement: OptionPaiement | null }

/** Joint à une erreur 409, à côté de `erreur` : la version corrigée à afficher. */
export interface PanierCorrige {
  lignes: {
    varianteId: string;
    slug: string;
    nom: string;
    taille: string;
    couleur: string;
    photo: string | null;
    prixUnitaire: number;
    promo: boolean;
    quantite: number;
    /** Quantité encore disponible. 0 : l'article est parti. */
    stock: number;
  }[];
  total: number;
}

// Admin : formes déduites du schéma Prisma, le contrat ne donnant que les routes.

export interface MediaAdmin { id: string; type: 'PHOTO' | 'VIDEO'; cloudinaryId: string; url: string; alt: string }

export interface ProduitAdmin {
  id: string;
  nom: string;
  slug: string;
  description: string;
  matiere: string | null;
  categorieId: string;
  prix: number;
  prixPromo: number | null;
  promoDebut: string | null;
  promoFin: string | null;
  statut: StatutProduit;
  archiveLe: string | null;
  misEnAvant: boolean;
  publieLe: string | null;
  medias: MediaAdmin[];
  variantes: Variante[];
  /** Identifiants des articles de « Compléter la tenue ». */
  lies: string[];
}

export interface CategorieAdmin {
  id: string;
  nom: string;
  slug: string;
  image: string | null;
  visible: boolean;
  guideTailles: LigneGuide[] | null;
  /** Produits de la catégorie, hors corbeille. */
  nombre: number;
}

export interface CommandeAdmin {
  id: string;
  reference: string;
  /** null : la vendeuse a effacé les informations de cette cliente. Téléphone et quartier sont alors vides aussi. */
  prenom: string | null;
  /** « +221771234567 ». null : commande passée avant qu'il soit demandé, ou cliente effacée. */
  telephone: string | null;
  mode: ModeLivraison;
  quartier: string | null;
  paiement: Moyen | null;
  statut: Statut;
  /** La cliente a répondu « Oui, c'est envoyé ». */
  envoiConfirme: boolean;
  total: number;
  creeLe: string;
  lignes: {
    id: string;
    varianteId: string | null;
    nom: string;
    taille: string;
    couleur: string;
    promo: boolean;
    prixUnitaire: number;
    quantite: number;
    photo: string | null;
  }[];
}

/** Réponse de « Vendu » : la vente notée, et le nouveau stock de la taille. */
export interface VenteNotee { venteId: string; prixUnitaire: number; stock: number }

/** Une pièce vendue avec le bouton « Vendu ». */
export interface VenteHorsSite { id: string; nom: string; taille: string; couleur: string; promo: boolean; prixUnitaire: number; creeLe: string }

/** Commandes confirmées ou livrées, à la date de confirmation, plus les ventes hors du site. Toujours sans la livraison. */
export interface Ventes {
  periode: PeriodeVentes;
  /** Premier et dernier jour compris : "2026-12-01". */
  debut: string;
  fin: string;
  /** Le site et les ventes hors du site ensemble. */
  total: number;
  pieces: number;
  site: {
    total: number;
    commandes: number;
    pieces: number;
    /** Selon le moyen choisi par la cliente. AUTRE : elle règle avec la vendeuse. */
    moyens: Record<Moyen | 'AUTRE', { total: number; commandes: number }>;
  };
  horsSite: { total: number; pieces: number; ventes: VenteHorsSite[] };
  /** Les plus vendus d'abord, sur le site et en dehors. */
  articles: { produitId: string | null; nom: string; pieces: number; total: number }[];
}

export interface ReglagesAdmin {
  numeroWhatsapp: string;
  numeroPaiement: string;
  beneficiaire: string;
  lienWave: string | null;
  /** Vrai quand les accès Sonatel existent côté serveur. */
  orangeActif: boolean;
  seuilStock: number;
  tiktok: string | null;
  snapchat: string | null;
  accueil: Accueil;
  apropos: Apropos;
}

export interface AvisAdmin extends Avis { commandeId: string | null; accord: boolean; publie: boolean }

export type TypeAlerte = 'COMMANDE' | 'PAIEMENT_A_VERIFIER' | 'STOCK_BAS' | 'EPUISE' | 'PROMO_BIENTOT_FINIE';
export interface Alerte {
  id: string;
  type: TypeAlerte;
  message: string;
  commandeId: string | null;
  produitId: string | null;
  lue: boolean;
  creeLe: string;
}

export interface SignatureEnvoi { cloudName: string; apiKey: string; timestamp: number; dossier: string; signature: string }

export interface Statistiques {
  jours: 1 | 7 | 30;
  visiteuses: number;
  /** Même durée, juste avant. */
  precedentes: number;
  parJour: { jour: string; visiteuses: number }[];
  parcours: { produitVu: number; panier: number; whatsapp: number };
  provenances: { nom: string; visiteuses: number }[];
  produits: { id: string; nom: string; vues: number; ajouts: number; commandes: number }[];
}

export interface VisiteuseResume {
  id: string;
  numero: number;
  provenance: string;
  appareil: string;
  derniere: string;
  panierSansCommande: boolean;
}

export interface VisiteuseDetail extends VisiteuseResume {
  evenements: {
    action: string;
    date: string;
    detail: string | null;
    produit: { nom: string; slug: string } | null;
    commande: { id: string; reference: string } | null;
  }[];
}
