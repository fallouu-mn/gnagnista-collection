import type { Moyen, NouvelleCommande } from '@gnagnista/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { boutique } from '../../donnees/boutique';
import { requetes } from '../../donnees/requetes';
import { ErreurAffichable } from '../../donnees/transport';
import type { LigneComplete, PanierLu } from '../panier/lignes';
import { fermerPanier, retirerCommandees } from '../panier/store';
import { noter } from '../visites/visites';
import { notesDePrix } from './changements';
import { allerA, type CommandeEnCours, garderCommande, type Infos, ouvrirPanneau, useCommande, useVue } from './store';

export const cleCommande = (reference: string) => ['boutique', 'commande', reference];

/** Crée la commande. Le serveur relit tout : le total envoyé sert seulement à savoir si la cliente a vu le bon. */
export function useCommander() {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async ({ moyen, panier, infos }: { moyen: Moyen | null; panier: PanierLu; infos: Infos }) => {
      const ancienne = useCommande.getState().commande;
      // Une seule commande attend un paiement à la fois. Si l'annulation échoue, le serveur la fait après 24 heures.
      if (ancienne?.etape === 'A_PAYER') await boutique.abandonner(ancienne.reference, ancienne.jeton).catch(() => {});
      const lignes = panier.lignes.filter((l) => l.quantite > 0).map(({ varianteId, quantite }) => ({ varianteId, quantite }));
      const base = { lignes, prenom: infos.prenom.trim(), telephone: infos.telephone.trim(), paiement: moyen, totalVu: panier.total };
      const corps: NouvelleCommande = infos.mode === 'RETRAIT' ? { ...base, mode: 'RETRAIT' } : { ...base, mode: 'LIVRAISON', quartier: infos.quartier.trim() };
      return { lignes, creee: await boutique.creerCommande(corps) };
    },
    onSuccess: ({ lignes, creee: c }, { moyen, infos }) => {
      const commande: CommandeEnCours = { reference: c.reference, jeton: c.jeton, moyen, etape: c.paiement ? 'A_PAYER' : 'PRETE', whatsappUrl: c.whatsappUrl, lignes, creeLe: Date.now(), prenom: infos.prenom.trim(), mode: infos.mode };
      if (c.paiement) cache.setQueryData(cleCommande(c.reference), { reference: c.reference, statut: 'PAIEMENT_ATTENDU', total: c.total, paiement: c.paiement });
      else retirerCommandees(lignes);
      garderCommande(commande);
      fermerPanier();
      ouvrirPanneau();
      noter(c.paiement ? 'PAIEMENT_OUVERT' : 'WHATSAPP_OUVERT', { detail: c.reference });
      const url = c.paiement?.mode === 'lien' ? c.paiement.url : c.whatsappUrl;
      // Dans le même onglet : un nouvel onglet ouvert après une attente est bloqué sur iPhone.
      if (url) location.assign(url);
    },
    onError: async (erreur, { panier }) => {
      if (!(erreur instanceof ErreurAffichable)) return;
      if (erreur.panier) {
        await relirePrix(panier.lignes);
        useVue.setState({ avertissement: erreur.message, notes: notesDePrix(panier.lignes, erreur.panier) });
        allerA('panier');
      } else if (erreur.champs.prenom || erreur.champs.telephone || erreur.champs.quartier) allerA('infos');
    },
  });
  async function relirePrix(lignes: LigneComplete[]) {
    await Promise.all(lignes.map((l) => cache.invalidateQueries({ queryKey: requetes.produit(l.slug).queryKey, refetchType: 'all' })));
    void cache.invalidateQueries({ queryKey: ['boutique', 'produits'] });
  }
}
