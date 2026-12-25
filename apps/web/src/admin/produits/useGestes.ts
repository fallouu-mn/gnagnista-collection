import { detailTaille, fcfa, type ProduitAdmin, type StatutProduit } from '@gnagnista/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { admin } from '../../donnees/admin';
import { toast } from '../../ui';
import { montrerErreur, rafraichir, requetes, useAction, useAnnulation } from '../donnees';
import { majuscule } from '../outils';
import { couverture, nomTaille } from './calculs';

type Visible = Exclude<StatutProduit, 'ARCHIVE'>;
const image = (p: ProduitAdmin) => couverture(p) ?? undefined;
const TOUCHES = ['produits', 'categories', 'alertes'] as const;

/**
 * Masquer, remettre en ligne, dupliquer, supprimer et remettre. Chaque geste s'annule depuis son toast.
 * Un nom d'article est masculin ou féminin : jamais d'adjectif ni de participe accordé juste après lui.
 */
export function useGestes() {
  const aller = useNavigate();
  const cache = useQueryClient();
  const annulation = useAnnulation();
  const change = [...TOUCHES];

  const statut = useAction(({ p, vers }: { p: ProduitAdmin; vers: Visible }) => admin.modifierProduit(p.id, { statut: vers }), {
    change,
    succes: (_, { p, vers }) => toast({
      image: image(p), texte: vers === 'EN_LIGNE' ? `${p.nom} est en ligne` : `${p.nom} n’est plus en ligne`, detail: vers === 'EN_LIGNE' ? undefined : 'Vos clientes ne voient plus cet article',
      annuler: annulation(change, () => admin.modifierProduit(p.id, { statut: p.statut as Visible })),
    }),
  });

  const copie = useAction((p: ProduitAdmin) => admin.dupliquerProduit(p.id), {
    change,
    succes: (nouveau) => {
      cache.setQueryData(requetes.produits().queryKey, (l) => l && [nouveau, ...l]);
      void aller(`/admin/produits/${nouveau.id}/modifier`);
      toast({ image: image(nouveau), texte: 'Copie créée', detail: 'Changez ce qui est différent, puis publiez', annuler: () => { void aller('/admin/produits'); annulation(change, () => admin.supprimerProduit(nouveau.id))(); } });
    },
  });

  const suppression = useAction((p: ProduitAdmin) => admin.supprimerProduit(p.id), {
    change,
    succes: (_, p) => {
      // Depuis la liste, on y reste, avec la recherche en cours.
      if (location.pathname !== '/admin/produits') void aller('/admin/produits', { replace: true });
      toast({ image: image(p), texte: `${p.nom} est dans la corbeille`, detail: 'Vous avez 30 jours pour remettre cet article', annuler: annulation(change, () => admin.restaurerProduit(p.id, p.statut as Visible)) });
    },
  });

  const retour = useAction((p: ProduitAdmin) => admin.restaurerProduit(p.id), {
    change,
    succes: (p) => toast({ image: image(p), texte: `${p.nom} est de retour`, detail: 'L’article est masqué : vérifiez-le, puis remettez-le en ligne', action: { texte: 'Voir', faire: () => { void aller(`/admin/produits/${p.id}`); } } }),
  });

  return {
    changerStatut: statut.lancer, dupliquer: copie.lancer, supprimer: suppression.lancer, remettre: retour.lancer,
    enCours: statut.enCours || copie.enCours || suppression.enCours || retour.enCours,
  };
}

const CLE_VENTE = ['admin', 'vente'];
interface Vente { produit: ProduitAdmin; varianteId: string; nom: string; /** Présent : c'est « Annuler », la pièce revient. */ venteId?: string }

/** « Vendu » hors du site, et son annulation. L'écran change tout de suite, et les touchers rapides partent l'un après l'autre. */
export function useVendu() {
  const cache = useQueryClient();
  const poser = (id: string, calculer: (stock: number) => number) => cache.setQueryData(requetes.produits().queryKey, (liste) => liste?.map((p) => (
    p.variantes.some((v) => v.id === id) ? { ...p, variantes: p.variantes.map((v) => (v.id === id ? { ...v, stock: calculer(v.stock) } : v)) } : p)));
  const dernier = () => cache.isMutating({ mutationKey: CLE_VENTE }) <= 1;
  const ecart = (v: Vente) => (v.venteId ? 1 : -1);

  const m = useMutation({
    mutationKey: CLE_VENTE, scope: { id: 'vente' }, networkMode: 'always',
    mutationFn: async ({ varianteId, venteId }: Vente) => (venteId ? admin.annulerVente(venteId).then(() => null) : admin.noterVente(varianteId)),
    onMutate: (v) => {
      void cache.cancelQueries({ queryKey: requetes.produits().queryKey });
      poser(v.varianteId, (n) => n + ecart(v));
    },
    onError: (e, v) => {
      poser(v.varianteId, (n) => n - ecart(v));
      montrerErreur(e);
    },
    onSuccess: (vente, v) => {
      const base = { cle: `vente-${v.varianteId}`, image: image(v.produit) };
      if (!vente) return toast({ ...base, texte: 'Vente annulée', detail: 'La pièce est revenue en stock' });
      if (dernier()) poser(v.varianteId, () => vente.stock);
      toast({
        ...base, texte: `${v.produit.nom}, ${v.nom}`, detail: `Vendu à ${fcfa(vente.prixUnitaire)}. Stock : ${vente.stock + 1} vers ${vente.stock}`,
        annuler: () => m.mutate({ ...v, venteId: vente.venteId }),
      });
    },
    onSettled: () => { if (dernier()) void rafraichir(cache, ['produits', 'ventes', 'alertes']); },
  });
  return m.mutate;
}

/** Pièces en plus ou en moins par taille, sans noter de vente. Le serveur ajoute l'écart au stock du moment. */
export function useCorrection() {
  const cache = useQueryClient();
  const annulation = useAnnulation();
  const envoyer = (p: ProduitAdmin, ecarts: Record<string, number>, sens: 1 | -1) => admin.modifierProduit(p.id, {
    variantes: p.variantes.map(({ stock: _stock, ...v }) => ({ ...v, changement: sens * (ecarts[v.id] ?? 0) })),
  });
  const m = useMutation({
    networkMode: 'always',
    mutationFn: ({ p, ecarts }: { p: ProduitAdmin; ecarts: Record<string, number> }) => envoyer(p, ecarts, 1),
    onSuccess: (apres, { p, ecarts }) => {
      cache.setQueryData(requetes.produits().queryKey, (l) => l?.map((x) => (x.id === apres.id ? apres : x)));
      const changees = apres.variantes.filter((v) => ecarts[v.id]);
      toast({
        image: image(p), texte: `${p.nom} : stock corrigé`,
        detail: changees.length > 2 ? `${changees.length} tailles changées` : changees.map((v) => `${majuscule(detailTaille(nomTaille(apres, v)))} : ${v.stock - ecarts[v.id]!} vers ${v.stock}`).join(', '),
        annuler: annulation([...TOUCHES], () => envoyer(p, ecarts, -1)),
      });
    },
    onError: montrerErreur,
    onSettled: () => { void rafraichir(cache, [...TOUCHES]); },
  });
  return { corriger: m.mutate, enCours: m.isPending };
}
