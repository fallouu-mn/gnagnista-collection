/**
 * DONNÉES D'EXEMPLE, reprises de docs/maquette. Noms, prix et stocks sont inventés : jamais en production.
 * Sert au site sans serveur (VITE_MOCK=1) et à « npm run db:seed ».
 * Un média dont l'identifiant commence par « / » est un fichier du site (apps/web/public), pas une image Cloudinary.
 */
import type { AccueilAdmin, Apropos, CategorieAdmin, LigneGuide, ProduitAdmin, ProduitCarte, ProduitDetail, ReglagesAdmin } from './contrat';
import { A_DEUX_DEPART } from './duos';
import { finDeJournee, pourcentage, prixActif } from './prix';

export const GUIDE_EXEMPLE: LigneGuide[] = [
  { taille: 'S', poitrine: '84-88', hanches: '90-94' },
  { taille: 'M', poitrine: '89-94', hanches: '95-100' },
  { taille: 'L', poitrine: '95-101', hanches: '101-107' },
  { taille: 'XL', poitrine: '102-108', hanches: '108-114' },
];

export const CATEGORIES_EXEMPLE: Omit<CategorieAdmin, 'nombre'>[] = [
  { id: 'cat-ensembles', nom: 'Ensembles', slug: 'ensembles', image: null, visible: true, guideTailles: GUIDE_EXEMPLE },
  { id: 'cat-robes', nom: 'Robes', slug: 'robes', image: null, visible: true, guideTailles: GUIDE_EXEMPLE },
  { id: 'cat-jupes', nom: 'Jupes', slug: 'jupes', image: null, visible: true, guideTailles: GUIDE_EXEMPLE },
];

interface Modele {
  cle: string; nom: string; slug: string; categorieId: string; prix: number; prixPromo?: number;
  couleur: string; codeCouleur: string; stocks: Record<string, number>; description: string; lies: string[];
}

/** Du plus récent au plus ancien, comme dans la maquette. */
const MODELES: Modele[] = [
  { cle: 'rouge', nom: 'Ensemble Sira rouge', slug: 'ensemble-sira-rouge', categorieId: 'cat-ensembles', prix: 25000, prixPromo: 20000, couleur: 'rouge', codeCouleur: '#E5303A', stocks: { S: 3, M: 5, L: 2, XL: 0 }, description: 'Tunique cape à col noué et pantalon fluide assorti.', lies: ['marine', 'jaune'] },
  { cle: 'awa', nom: 'Robe Awa léopard', slug: 'robe-awa-leopard', categorieId: 'cat-robes', prix: 15000, couleur: 'léopard', codeCouleur: '#B07A45', stocks: { S: 1, M: 2, L: 4 }, description: 'Robe courte imprimée, épaules découvertes et manches bouffantes.', lies: ['rouge', 'marine'] },
  { cle: 'marine', nom: 'Ensemble Sira marine', slug: 'ensemble-sira-marine', categorieId: 'cat-ensembles', prix: 25000, couleur: 'marine', codeCouleur: '#1D2A4D', stocks: { S: 4, M: 2, L: 3, XL: 1 }, description: 'Tunique cape à col noué et pantalon fluide assorti.', lies: ['rouge', 'jaune'] },
  { cle: 'jaune', nom: 'Ensemble Mame jaune', slug: 'ensemble-mame-jaune', categorieId: 'cat-ensembles', prix: 22000, prixPromo: 18700, couleur: 'jaune', codeCouleur: '#EBDD9A', stocks: { 'Taille unique': 6 }, description: 'Tunique ample à épaule tombante et pantalon large.', lies: ['marron', 'rouge'] },
  { cle: 'marron', nom: 'Ensemble Mame cacao', slug: 'ensemble-mame-cacao', categorieId: 'cat-ensembles', prix: 22000, couleur: 'cacao', codeCouleur: '#5A3A2B', stocks: { 'Taille unique': 2 }, description: 'Tunique ample et pantalon large, coupe très fluide.', lies: ['jaune', 'rouge'] },
];

const JOUR = 86_400_000;

/** Les promos finissent 8 jours après `maintenant` : les exemples ne périment pas. */
export function produitsExemple(maintenant = new Date()): ProduitAdmin[] {
  const promoFin = finDeJournee(new Date(maintenant.getTime() + 8 * JOUR).toISOString().slice(0, 10)).toISOString();
  return MODELES.map((m, i) => ({
    id: `ex-${m.cle}`,
    nom: m.nom,
    slug: m.slug,
    description: m.description,
    matiere: null,
    categorieId: m.categorieId,
    prix: m.prix,
    prixPromo: m.prixPromo ?? null,
    promoDebut: null,
    promoFin: m.prixPromo ? promoFin : null,
    statut: 'EN_LIGNE',
    archiveLe: null,
    misEnAvant: false,
    publieLe: new Date(maintenant.getTime() - (i + 1) * JOUR).toISOString(),
    medias: [1, 2].map((n) => ({
      id: `ex-${m.cle}-photo-${n}`, type: 'PHOTO', cloudinaryId: `/photos/${m.cle}${n}.jpg`, url: `/photos/${m.cle}${n}.jpg`,
      alt: n === 1 ? m.nom : `${m.nom}, autre vue`,
    })),
    variantes: Object.entries(m.stocks).map(([taille, stock]) => ({
      id: `ex-${m.cle}-${taille.toLowerCase().replace(/\s+/g, '-')}`, taille, couleur: m.couleur, codeCouleur: m.codeCouleur, stock,
    })),
    lies: m.lies.map((cle) => `ex-${cle}`),
  }));
}

export const ACCUEIL_EXEMPLE: AccueilAdmin = {
  videos: [
    { id: '/videos/v1.mp4', affiche: '/photos/p1.jpg', lien: '/produit/robe-awa-leopard' },
    { id: '/videos/v2.mp4', affiche: '/photos/p2.jpg', lien: '/produit/ensemble-sira-rouge' },
    { id: '/videos/v3.mp4', affiche: '/photos/p3.jpg', lien: '/produit/ensemble-mame-jaune' },
  ],
  phrases: ['Gnagnista Collection', 'Entrez, on vous habille'],
  aDeux: {
    ...A_DEUX_DEPART,
    duos: [
      { nom: 'Rouge et marine', photo: '/photos/duo1.jpg', points: [{ x: 25, y: 42 }, { x: 70, y: 40 }], produits: ['ex-rouge', 'ex-marine'] },
      { nom: 'Jaune et cacao', photo: '/photos/duo2.jpg', points: [{ x: 24, y: 44 }, { x: 76, y: 44 }], produits: ['ex-jaune', 'ex-marron'] },
    ],
  },
};

/** Vraies informations du cahier des charges. Zones, délai, prix de la livraison et horaires confirmés le 24 décembre 2026. Les échanges attendent Gnagna : vides, donc cachés. */
export const APROPOS: Apropos = {
  photo: '/photos/gnagna-portrait.jpg',
  nom: 'Gnagna Diouf',
  titre: 'Miss Grand Bal 2025',
  activite: 'Mannequin dans les salons les plus populaires du Sénégal',
  diplome: 'Licence en informatique de gestion, UCAO Saint-Michel',
  histoire: [
    'La mode est ma passion. Elle m’a menée sur les podiums des salons les plus populaires du Sénégal, où je défile comme mannequin. En 2025, elle m’a offert une couronne : j’ai été élue Miss Grand Bal.',
    'Derrière la couronne, il y a aussi une diplômée, avec une licence en informatique de gestion de l’UCAO Saint-Michel. Gnagnista Collection réunit tout cela : des tenues qui ont de l’allure, une commande simple, et moi au bout du message pour vous répondre.',
  ].join('\n'),
  lancement: '2026-12',
  ville: 'Thiaroye',
  zones: 'Partout dans le monde',
  delai: 'En moins de 24 h au Sénégal',
  fraisLivraison: 'Fixé par le livreur, selon l’endroit',
  retrait: 'Oui, à Thiaroye',
  echanges: '',
  horaires: '24 h sur 24, 7 jours sur 7',
};

export const REGLAGES_EXEMPLE: ReglagesAdmin = {
  numeroWhatsapp: '221783655983',
  numeroPaiement: '221783655983',
  beneficiaire: 'Gnagna Diouf',
  lienWave: null,
  orangeActif: false,
  seuilStock: 2,
  tiktok: 'https://www.tiktok.com/@missgrandbal2025',
  snapchat: 'https://www.snapchat.com/@gnagnistadiou22',
  accueil: ACCUEIL_EXEMPLE,
  apropos: APROPOS,
};

/** Clientes à contacter. Leurs avis ne sont pas reçus : aucun texte, donc rien n'est publié. */
export const CLIENTES_A_CONTACTER = ['Fatou Ndoye', 'Madeleine', 'Ndeye Fatou Laye Ndiang'];

type CategorieCourte = { id: string; nom: string; slug: string };

export function versCarte(p: ProduitAdmin, categories: CategorieCourte[], seuil: number, maintenant = new Date()): ProduitCarte {
  const c = categories.find((x) => x.id === p.categorieId);
  const promo = {
    prix: p.prix, prixPromo: p.prixPromo,
    promoDebut: p.promoDebut ? new Date(p.promoDebut) : null, promoFin: p.promoFin ? new Date(p.promoFin) : null,
  };
  const reduction = pourcentage(promo, maintenant);
  return {
    id: p.id, nom: p.nom, slug: p.slug,
    categorie: { nom: c?.nom ?? '', slug: c?.slug ?? '' },
    prix: p.prix, prixActif: prixActif(promo, maintenant), pourcentage: reduction,
    promoFin: reduction ? p.promoFin : null,
    photos: p.medias.filter((m) => m.type === 'PHOTO').slice(0, 2).map(({ url, alt }) => ({ url, alt })),
    stockTotal: p.variantes.reduce((somme, v) => somme + v.stock, 0),
    seuil,
  };
}

/** `enLigne` : les produits visibles dans la boutique. */
export function versDetail(
  p: ProduitAdmin, enLigne: ProduitAdmin[], categories: (CategorieCourte & { guideTailles: LigneGuide[] | null })[], seuil: number, maintenant = new Date(),
): ProduitDetail {
  const carte = (x: ProduitAdmin) => versCarte(x, categories, seuil, maintenant);
  const autres = enLigne.filter((x) => x.id !== p.id);
  return {
    ...carte(p),
    photos: p.medias.filter((m) => m.type === 'PHOTO').map(({ url, alt }) => ({ url, alt })),
    description: p.description,
    matiere: p.matiere,
    variantes: p.variantes,
    guideTailles: categories.find((c) => c.id === p.categorieId)?.guideTailles ?? null,
    tenue: p.lies.flatMap((id) => autres.filter((x) => x.id === id)).map(carte),
    proches: [...autres].sort((a, b) => Number(b.categorieId === p.categorieId) - Number(a.categorieId === p.categorieId)).slice(0, 4).map(carte),
  };
}
