/** Base de données factice, partagée par la boutique et l'admin, gardée sur l'appareil pour survivre à un rechargement. */
import type { AvisAdmin, CategorieAdmin, CommandeAdmin, ProduitAdmin, ReglagesAdmin, VideoAdmin } from '@gnagnista/shared';
import { detailTaille, total } from '@gnagnista/shared';
import { CATEGORIES_EXEMPLE, CLIENTES_A_CONTACTER, produitsExemple, REGLAGES_EXEMPLE } from '@gnagnista/shared/exemples';
import { ErreurAffichable } from '../transport';

export interface CommandeGardee extends CommandeAdmin {
  jeton: string;
  /** Pièces vraiment retirées du stock, par ligne : annuler rend exactement ce nombre. */
  retire: Record<string, number>;
  /** La date de la vente. */
  confirmeeLe?: string | null;
}

/** Une pièce vendue hors du site. */
export interface VenteGardee { id: string; produitId: string; varianteId: string; nom: string; taille: string; couleur: string; promo: boolean; prixUnitaire: number; creeLe: string }

/** `arrivee` : l'envoi est fini. `supprimee` : « Annuler » peut encore la remettre. */
export interface VideoGardee extends VideoAdmin { largeur: number; hauteur: number; sonore: boolean; arrivee?: boolean; supprimee?: boolean }

export interface Etat {
  v: 3;
  produits: ProduitAdmin[];
  categories: Omit<CategorieAdmin, 'nombre'>[];
  reglages: ReglagesAdmin;
  commandes: CommandeGardee[];
  ventes: VenteGardee[];
  avis: AvisAdmin[];
  /** Vide au départ : la boutique n'a encore aucune vidéo. */
  videos: VideoGardee[];
  /** L'offre des vidéos est presque finie : elles ne se lisent plus. Pour les essais. */
  economie?: boolean;
  alertesLues: string[];
  connectee: string | null;
  prochainNumero: number;
}

const CLE = 'gc-exemple';

/** Les 3 commandes inventées de la maquette. */
function commandesDepart(produits: ProduitAdmin[]): CommandeGardee[] {
  const HEURE = 3_600_000;
  const modeles = [
    { ref: 'GNA-0041', prenom: 'Aminata', telephone: '+221771110041', quartier: 'Médina', statut: 'NOUVELLE', age: 2, lignes: [['marine', 'M', 25000]] },
    { ref: 'GNA-0040', prenom: 'Khady', telephone: '+221761110040', quartier: 'Pikine', statut: 'CONFIRMEE', age: 26, lignes: [['awa', 'L', 15000], ['jaune', 'Taille unique', 18700]] },
    { ref: 'GNA-0039', prenom: 'Sokhna', telephone: '+33611100039', quartier: 'Mermoz', statut: 'LIVREE', age: 72, lignes: [['rouge', 'S', 20000]] },
  ] as const;
  return modeles.map((m) => {
    const lignes = m.lignes.map(([cle, taille, prixUnitaire], i) => {
      const p = produits.find((x) => x.id === `ex-${cle}`)!;
      const v = p.variantes.find((x) => x.taille === taille)!;
      return {
        id: `${m.ref}-${i}`, varianteId: v.id, nom: p.nom, taille, couleur: v.couleur, promo: prixUnitaire < p.prix, prixUnitaire, quantite: 1,
        photo: p.medias[0]?.url ?? null,
      };
    });
    return {
      id: `cmd-${m.ref}`, reference: m.ref, prenom: m.prenom, telephone: m.telephone, mode: 'LIVRAISON', quartier: m.quartier, paiement: null, statut: m.statut, envoiConfirme: m.statut !== 'NOUVELLE',
      total: total(lignes), creeLe: new Date(Date.now() - m.age * HEURE).toISOString(), lignes, jeton: `exemple-${m.ref}`,
      confirmeeLe: m.statut === 'NOUVELLE' ? null : new Date(Date.now() - (m.age - 1) * HEURE).toISOString(),
      retire: m.statut === 'NOUVELLE' ? {} : Object.fromEntries(lignes.map((l) => [l.id, l.quantite])),
    };
  });
}

function depart(): Etat {
  const produits = produitsExemple();
  return {
    v: 3, produits, categories: structuredClone(CATEGORIES_EXEMPLE), reglages: structuredClone(REGLAGES_EXEMPLE), commandes: commandesDepart(produits),
    avis: CLIENTES_A_CONTACTER.map((nom, i) => ({ id: `avis-${i + 1}`, nom, message: '', commandeId: null, accord: false, publie: false })),
    videos: [], ventes: [], alertesLues: [], connectee: null, prochainNumero: 42,
  };
}

let etat: Etat | null = null;
let changements = 0;
export const version = (): string => String(changements);

// La vendeuse et la cliente dans deux onglets : l'un voit ce que l'autre change.
if (typeof addEventListener === 'function') addEventListener('storage', (e) => {
  if (e.key !== CLE) return;
  etat = null;
  changements += 1;
});

function garder(e: Etat): void {
  etat = e;
  changements += 1;
  try { localStorage.setItem(CLE, JSON.stringify(e)); } catch { /* navigation privée ou mémoire pleine : on continue sans garder */ }
}

export function lire(): Readonly<Etat> {
  if (etat) return etat;
  try {
    const lu = JSON.parse(localStorage.getItem(CLE) ?? 'null') as Etat | null;
    // Un état gardé avant les vidéos n'en a pas la liste.
    if (lu?.v === 3) return (etat = { ...lu, videos: lu.videos ?? [] });
  } catch { /* illisible : on repart du début */ }
  return (etat = depart());
}

/** Comme une transaction : si `action` échoue, rien ne change. */
export function ecrire<T>(action: (e: Etat) => T): T {
  const copie = structuredClone(lire()) as Etat;
  const resultat = action(copie);
  garder(copie);
  return resultat;
}

export const remettreAZero = (): void => garder(depart());

/** Un court délai, pour voir les états de chargement. */
export async function attendre<T>(action: () => T): Promise<T> {
  await new Promise((ok) => setTimeout(ok, import.meta.env.MODE === 'test' ? 0 : 250));
  return structuredClone(action());
}

export const introuvable = (message: string) => new ErreurAffichable(message, 'INTROUVABLE', 404);
export const nouvelId = () => crypto.randomUUID();

export function trouverVariante(e: Readonly<Etat>, id: string | null) {
  for (const produit of e.produits) {
    const variante = produit.variantes.find((v) => v.id === id);
    if (variante) return { produit, variante };
  }
  return null;
}

/** `tolerant` : la cliente a déjà payé, on réserve ce qui reste sans refuser. Le stock ne devient jamais négatif. */
export function retirerStock(e: Etat, c: CommandeGardee, tolerant: boolean): void {
  for (const l of c.lignes) {
    const v = trouverVariante(e, l.varianteId)?.variante;
    const dispo = v?.stock ?? 0;
    if (dispo < l.quantite && !tolerant) {
      throw new ErreurAffichable(`Il reste ${dispo} pièce${dispo > 1 ? 's' : ''} de ${l.nom} en ${detailTaille(l.taille)}. Ajustez le stock avant de confirmer.`, 'STOCK_INSUFFISANT', 409);
    }
    const pris = Math.min(dispo, l.quantite);
    if (v) v.stock -= pris;
    c.retire[l.id] = pris;
  }
}

export function rendreStock(e: Etat, c: CommandeGardee): void {
  for (const l of c.lignes) {
    const v = trouverVariante(e, l.varianteId)?.variante;
    if (v) v.stock += c.retire[l.id] ?? 0;
  }
  c.retire = {};
}
