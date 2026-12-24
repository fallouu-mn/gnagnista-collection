import type { ProduitAdmin, StatutProduit } from '@gnagnista/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { admin } from '../../donnees/admin';
import { toast } from '../../ui';
import { montrerErreur, rafraichir, requetes, useAction, useAnnulation } from '../donnees';
import { couverture } from './calculs';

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

const CLE_STOCK = ['admin', 'stock'];
interface Changement { produit: ProduitAdmin; varianteId: string; nom: string; changement: -1 | 1; muet?: boolean }

/** Une pièce de plus ou de moins. L'écran change tout de suite, et les touchers rapides partent l'un après l'autre. */
export function useStock() {
  const cache = useQueryClient();
  const poser = (id: string, calculer: (stock: number) => number) => cache.setQueryData(requetes.produits().queryKey, (liste) => liste?.map((p) => (
    p.variantes.some((v) => v.id === id) ? { ...p, variantes: p.variantes.map((v) => (v.id === id ? { ...v, stock: calculer(v.stock) } : v)) } : p)));
  const dernier = () => cache.isMutating({ mutationKey: CLE_STOCK }) <= 1;

  const m = useMutation({
    mutationKey: CLE_STOCK, scope: { id: 'stock' }, networkMode: 'always',
    mutationFn: ({ varianteId, changement }: Changement) => admin.changerStock(varianteId, changement),
    onMutate: ({ varianteId, changement }) => {
      void cache.cancelQueries({ queryKey: requetes.produits().queryKey });
      poser(varianteId, (n) => n + changement);
    },
    onError: (e, { varianteId, changement }) => {
      poser(varianteId, (n) => n - changement);
      montrerErreur(e);
    },
    onSuccess: ({ stock }, c) => {
      if (dernier()) poser(c.varianteId, () => stock);
      toast({
        cle: `stock-${c.varianteId}`, image: image(c.produit), texte: `${c.produit.nom}, ${c.nom}`, detail: `Stock : ${stock - c.changement} vers ${stock}`,
        annuler: c.muet ? undefined : () => m.mutate({ ...c, changement: c.changement === 1 ? -1 : 1, muet: true }),
      });
    },
    onSettled: () => { if (dernier()) void rafraichir(cache, ['produits', 'alertes']); },
  });
  return m.mutate;
}
