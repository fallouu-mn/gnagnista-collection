import type {
  ADeux, Avis, Categorie, CommandeCreee, CommandeSuivie, EnvoiEvenements, FiltresProduits, NouvelleCommande, PageProduits, ProduitDetail, Reglages, VideosBoutique,
} from '@gnagnista/shared';
import { boutiqueExemple } from './exemple/boutique';
import { parametres, requete } from './transport';
import { noterVersion, prendreRang } from './version';

/** Tout ce que la boutique peut demander. Une seule interface, deux versions : serveur et exemple. */
export interface ApiBoutique {
  produits(filtres?: FiltresProduits, signal?: AbortSignal): Promise<PageProduits>;
  produit(slug: string, signal?: AbortSignal): Promise<ProduitDetail>;
  categories(signal?: AbortSignal): Promise<Categorie[]>;
  reglages(signal?: AbortSignal): Promise<Reglages>;
  aDeux(signal?: AbortSignal): Promise<ADeux>;
  avis(signal?: AbortSignal): Promise<Avis[]>;
  videos(signal?: AbortSignal): Promise<VideosBoutique>;
  /** Un nombre, rien de plus. Un échec ne dérange jamais la cliente. */
  vueVideo(id: string): void;
  /** Dit seulement si la boutique a changé : le numéro va à `noterVersion`. */
  version(): Promise<void>;
  /** Une erreur 409 porte `panier`, la version corrigée à afficher. */
  creerCommande(commande: NouvelleCommande): Promise<CommandeCreee>;
  commande(reference: string, jeton: string): Promise<CommandeSuivie>;
  capture(reference: string, jeton: string): Promise<{ whatsappUrl: string }>;
  /** « Oui, c'est envoyé ». */
  confirmerEnvoi(reference: string, jeton: string): Promise<void>;
  abandonner(reference: string, jeton: string): Promise<void>;
  /** Part même si la page se ferme. Un échec ne dérange jamais la cliente. */
  evenements(envoi: EnvoiEvenements): void;
}

const e = encodeURIComponent;

const boutiqueServeur: ApiBoutique = {
  produits: (filtres = {}, signal) => requete(`/products${parametres(filtres)}`, { signal }),
  produit: (slug, signal) => requete(`/products/${e(slug)}`, { signal }),
  categories: async (signal) => (await requete<{ categories: Categorie[] }>('/categories', { signal })).categories,
  reglages: (signal) => requete('/settings', { signal }),
  aDeux: (signal) => requete('/duos', { signal }),
  avis: async (signal) => (await requete<{ avis: Avis[] }>('/testimonials', { signal })).avis,
  videos: (signal) => requete('/videos', { signal }),
  vueVideo: (id) => { navigator.sendBeacon(`/api/videos/${e(id)}/vue`); },
  version: async () => {
    const rang = prendreRang();
    noterVersion(String((await requete<{ version: number }>('/version')).version), rang);
  },
  creerCommande: (corps) => requete('/orders', { methode: 'POST', corps }),
  commande: (reference, jeton) => requete(`/orders/${e(reference)}`, { jeton }),
  capture: (reference, jeton) => requete(`/orders/${e(reference)}/capture`, { methode: 'POST', jeton }),
  confirmerEnvoi: async (reference, jeton) => { await requete(`/orders/${e(reference)}/envoye`, { methode: 'POST', jeton }); },
  abandonner: async (reference, jeton) => { await requete(`/orders/${e(reference)}/abandon`, { methode: 'POST', jeton }); },
  evenements: (envoi) => {
    navigator.sendBeacon('/api/events', new Blob([JSON.stringify(envoi)], { type: 'application/json' }));
  },
};

// Remplacé à la construction : sans VITE_MOCK=1, les données d'exemple ne sont pas dans le site publié.
export const boutique: ApiBoutique = import.meta.env.VITE_MOCK === '1' ? boutiqueExemple : boutiqueServeur;
