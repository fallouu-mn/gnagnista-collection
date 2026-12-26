import type { ModifProduit, NouveauProduit, ProduitAdmin } from '@gnagnista/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { admin } from '../../donnees/admin';
import { ErreurAffichable } from '../../donnees/transport';
import { poser, rafraichir, requetes } from '../donnees';
import { creationArrivee, type Fiche, modifArrivee, versModif, versNouveau } from './modele';

/** Sans réponse claire du serveur, l'envoi est peut-être arrivé quand même. */
const incertaine = (e: unknown) => e instanceof ErreurAffichable && (e.statut === 0 || e.statut >= 500);

type Doute = { type: 'creation'; envoi: NouveauProduit } | { type: 'modif'; envoi: ModifProduit; avant: ProduitAdmin };
export type Resultat = { produit: ProduitAdmin } | { aRevoir: ProduitAdmin };

/**
 * Enregistre la fiche une seule fois, même si la réponse se perd.
 * `aRevoir` : l'envoi d'avant était arrivé, mais la vendeuse a changé la fiche depuis. Elle repart du vrai stock.
 */
export function useEnregistrer(depart: ProduitAdmin | undefined) {
  const cache = useQueryClient();
  const doute = useRef<Doute>(null);
  const relire = () => cache.fetchQuery({ ...requetes.produits(), staleTime: 0 });

  return async (f: Fiche, publier: boolean): Promise<Resultat> => {
    try {
      const produit = depart ? await modifier(depart, f, publier) : { produit: await creer(f) };
      doute.current = null;
      if ('produit' in produit) poser(cache, ['produits'], produit.produit);
      return produit;
    } finally {
      void rafraichir(cache, ['produits', 'categories', 'alertes']);
    }
  };

  async function creer(f: Fiche): Promise<ProduitAdmin> {
    const d = doute.current;
    const deja = d?.type === 'creation' ? creationArrivee(d.envoi, await relire()) : undefined;
    if (deja) return deja;
    const envoi = versNouveau(f);
    try {
      return await admin.creerProduit(envoi);
    } catch (e) {
      doute.current = incertaine(e) ? { type: 'creation', envoi } : null;
      throw e;
    }
  }

  async function modifier(p: ProduitAdmin, f: Fiche, publier: boolean): Promise<Resultat> {
    const avant = (await relire()).find((x) => x.id === p.id);
    if (!avant || avant.statut === 'ARCHIVE') throw new ErreurAffichable('Cet article n’existe plus.', 'INTROUVABLE', 404);
    const stocks = new Map(avant.variantes.map((v) => [v.id, v.stock]));
    const envoi: ModifProduit = { ...versModif(f, p, stocks), ...(publier && { statut: 'EN_LIGNE' }) };
    const d = doute.current;
    if (d?.type === 'modif' && modifArrivee(d.envoi, d.avant, avant)) {
      doute.current = null;
      return JSON.stringify(versModif(f, p, new Map(d.avant.variantes.map((v) => [v.id, v.stock])))) === JSON.stringify({ ...d.envoi, statut: undefined }) ? { produit: avant } : { aRevoir: avant };
    }
    if (Object.keys(envoi).length === 0) return { produit: avant };
    try {
      return { produit: await admin.modifierProduit(p.id, envoi) };
    } catch (e) {
      doute.current = incertaine(e) ? { type: 'modif', envoi, avant } : null;
      throw e;
    }
  }
}
