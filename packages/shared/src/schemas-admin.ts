/** Corps des écritures de l'admin. Le serveur les vérifie, les formulaires affichent les mêmes messages. */
import { z } from 'zod';
import { DUOS_MAX } from './duos';
import { lienWaveValide } from './paiement';
import { PROMO_SANS_FIN } from './promos';
import { VIDEO_ARTICLES_MAX } from './videos';

const texte = (max: number) => z.string().trim().max(max);
const vide = (max: number) => texte(max).nullable();
const jour = z.iso.date(PROMO_SANS_FIN);
const numero = z.string().regex(/^\d{9,15}$/, 'Écrivez le numéro avec l’indicatif, en chiffres seulement.');
const prix = z.int('Écrivez le prix en chiffres.').min(1, 'Écrivez le prix.').max(100_000_000);

export const ConnexionSchema = z.object({
  email: z.email('Écrivez votre adresse e-mail.'),
  motDePasse: z.string().min(1, 'Écrivez votre mot de passe.').max(200),
});
export type Connexion = z.infer<typeof ConnexionSchema>;

const GuideSchema = z.array(z.object({ taille: texte(20).min(1), poitrine: texte(20), hanches: texte(20) })).max(20).nullable();

const champsTaille = {
  taille: texte(20).min(1, 'Écrivez la taille.'),
  couleur: texte(30),
  codeCouleur: z.string().regex(/^#[0-9a-f]{6}$/i).nullable(),
};
/** Une taille ajoutée : on ne lui connaît que son stock de départ. */
const NouvelleTailleSchema = z.object({ ...champsTaille, id: z.undefined().optional(), stock: z.int().min(0, 'Le stock ne peut pas être négatif.').max(9999) });
/** Une taille déjà en base : +2, -1, ou 0. Jamais le stock total, qui effacerait une vente faite pendant la saisie. */
const TailleExistanteSchema = z.object({ ...champsTaille, id: z.string().min(1), stock: z.undefined().optional(), changement: z.int().min(-9999).max(9999) });

const champsProduit = {
  nom: texte(80).min(1, 'Donnez un nom à l’article.'),
  description: texte(2000),
  matiere: vide(120),
  categorieId: z.string().min(1, 'Choisissez une catégorie.'),
  prix,
  prixPromo: prix.nullable(),
  /** Dernier jour de la promo, "2026-12-31". Elle finit à 23 h 59. Obligatoire avec un prix promo : voir erreurFin(), que le serveur applique avec son horloge. */
  promoFin: jour.nullable(),
  misEnAvant: z.boolean(),
  medias: z.array(z.object({ type: z.enum(['PHOTO', 'VIDEO']), cloudinaryId: texte(200).min(1), alt: texte(160) })).max(9),
  variantes: z.array(NouvelleTailleSchema).max(60),
  lies: z.array(z.string()).max(8),
  statut: z.enum(['BROUILLON', 'EN_LIGNE', 'MASQUE']),
};

const PROMO_TROP_CHERE = { path: ['prixPromo'], message: 'Le prix promo doit être plus bas que le prix normal.' };

/** Un brouillon peut rester incomplet : le serveur vérifie photo et taille au moment de publier. */
export const NouveauProduitSchema = z.object(champsProduit)
  .partial({ description: true, matiere: true, prixPromo: true, promoFin: true, misEnAvant: true, medias: true, variantes: true, lies: true, statut: true })
  .refine((p) => p.prixPromo == null || p.prixPromo < p.prix, PROMO_TROP_CHERE);
export type NouveauProduit = z.infer<typeof NouveauProduitSchema>;

/** Si le prix ou la promo arrive seul, le serveur compare aussi avec la valeur en base. */
export const ModifProduitSchema = z.object({ ...champsProduit, variantes: z.array(z.union([TailleExistanteSchema, NouvelleTailleSchema])).max(60) }).partial()
  .refine((p) => p.prixPromo == null || p.prix == null || p.prixPromo < p.prix, PROMO_TROP_CHERE);
export type ModifProduit = z.infer<typeof ModifProduitSchema>;

/** À part de la réduction : les messages des articles et de la date restent lisibles. */
export const PromoSchema = z.object({ produits: z.array(z.string()).min(1, 'Choisissez au moins un article.').max(200), fin: jour })
  .and(z.union([z.object({ prixPromo: prix }), z.object({ pourcentage: z.int().min(1).max(90) })]));
export type Promo = z.infer<typeof PromoSchema>;

export const NouvelleCategorieSchema = z.object({ nom: texte(40).min(1, 'Donnez un nom à la catégorie.') });
export const ModifCategorieSchema = z.object({
  nom: texte(40).min(1, 'Donnez un nom à la catégorie.'), imageId: vide(200), visible: z.boolean(), guideTailles: GuideSchema,
}).partial();
export type ModifCategorie = z.infer<typeof ModifCategorieSchema>;
export const OrdreSchema = z.object({ ids: z.array(z.string()).min(1).max(100) });

const pourCent = z.number().min(0).max(100);
const PointSchema = z.object({ x: pourCent, y: pourCent });
const article = z.string().min(1, 'Choisissez les deux articles.').max(100);
export const ADeuxSchema = z.object({
  visible: z.boolean(),
  titre: texte(40).min(1, 'Écrivez le titre de la section.'),
  phrase: texte(200),
  duos: z.array(z.object({
    nom: texte(30).min(1, 'Donnez un nom court au duo.'),
    photo: vide(300),
    points: z.tuple([PointSchema, PointSchema]).nullable(),
    produits: z.tuple([article, article]).refine(([a, b]) => a !== b, 'Choisissez deux articles différents.'),
  })).max(DUOS_MAX),
});
export const AccueilSchema = z.object({
  videos: z.array(z.object({ id: texte(200).min(1), affiche: texte(300), lien: vide(200) })).max(3),
  phrases: z.array(texte(60).min(1)).max(4),
  /** Absent : la section « À porter à deux » ne change pas. */
  aDeux: ADeuxSchema.optional(),
});
export const AproposSchema = z.object({
  photo: vide(300), nom: texte(60), titre: texte(80), activite: texte(160), diplome: texte(160), histoire: texte(4000),
  lancement: z.string().regex(/^(\d{4}-(0[1-9]|1[0-2]))?$/, 'Choisissez un mois.'),
  ville: texte(60), zones: texte(200), delai: texte(80), fraisLivraison: texte(120), retrait: texte(120), echanges: texte(200), horaires: texte(120),
});

/** Changer l'un de ces champs redemande le mot de passe. */
export const REGLAGES_PROTEGES = ['numeroWhatsapp', 'numeroPaiement', 'beneficiaire', 'lienWave'] as const;
export const ModifReglagesSchema = z.object({
  numeroWhatsapp: numero,
  numeroPaiement: numero,
  beneficiaire: texte(60).min(1, 'Écrivez le nom du bénéficiaire.'),
  lienWave: z.string().trim().refine(lienWaveValide, 'Le lien Wave doit commencer par https://pay.wave.com/m/').nullable(),
  seuilStock: z.int().min(0).max(50),
  tiktok: z.url({ protocol: /^https$/ }).nullable(),
  snapchat: z.url({ protocol: /^https$/ }).nullable(),
  accueil: AccueilSchema,
  apropos: AproposSchema,
  motDePasse: z.string().max(200),
}).partial().refine((r) => !!r.motDePasse || REGLAGES_PROTEGES.every((c) => r[c] === undefined), {
  path: ['motDePasse'], message: 'Écrivez votre mot de passe pour changer ce réglage.',
});
export type ModifReglages = z.infer<typeof ModifReglagesSchema>;

/** Un avis se publie seulement avec un texte et l'accord de la cliente. */
export const avisPubliable = (a: { message: string; accord: boolean }): boolean => a.accord && a.message.trim() !== '';

const champsAvis = {
  nom: texte(60).min(1, 'Écrivez le nom de la cliente.'), message: texte(600), commandeId: z.string().nullable(), accord: z.boolean(), publie: z.boolean(),
};
const AVIS_INCOMPLET = { path: ['publie'], message: 'Pour publier, il faut le texte de l’avis et l’accord de la cliente.' };
export const NouvelAvisSchema = z.object(champsAvis).partial({ commandeId: true, accord: true, publie: true })
  .refine((a) => !a.publie || avisPubliable({ message: a.message, accord: !!a.accord }), AVIS_INCOMPLET);
export type NouvelAvis = z.infer<typeof NouvelAvisSchema>;
/** Le serveur complète avec la valeur en base, puis applique avisPubliable. */
export const ModifAvisSchema = z.object(champsAvis).partial();
export type ModifAvis = z.infer<typeof ModifAvisSchema>;

/** `id` : reprendre un envoi déjà commencé, avec une signature neuve. */
export const EnvoiVideoSchema = z.object({ id: z.string().max(64).optional() });
export const ModifVideoSchema = z.object({
  titre: texte(60),
  articles: z.array(z.string().min(1).max(64)).max(VIDEO_ARTICLES_MAX, 'Choisissez trois articles au plus.').refine((l) => new Set(l).size === l.length, 'Le même article est choisi deux fois.'),
  publiee: z.boolean(),
}).partial();
export type ModifVideo = z.infer<typeof ModifVideoSchema>;

export const LectureAlertesSchema = z.union([z.object({ ids: z.array(z.string()).min(1).max(200) }), z.object({ toutes: z.literal(true) })]);
export type LectureAlertes = z.infer<typeof LectureAlertesSchema>;
