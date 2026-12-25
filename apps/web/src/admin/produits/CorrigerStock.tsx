import { detailTaille, type ProduitAdmin } from '@gnagnista/shared';
import { useState } from 'react';
import { Bouton, Panneau } from '../../ui';
import { Quantite } from '../composants/Quantite';
import { nomTaille } from './calculs';
import { useCorrection } from './useGestes';

/** Un arrivage, une pièce abîmée, une erreur de compte : le stock change, sans noter de vente. */
export function CorrigerStock({ p }: { p: ProduitAdmin }) {
  const { corriger, enCours } = useCorrection();
  // Le stock à l'ouverture, puis ce qu'elle a choisi : on envoie l'écart, pour garder une vente arrivée entre-temps.
  const [saisie, setSaisie] = useState<Record<string, { avant: number; apres: number }> | null>(null);
  const ouvrir = () => setSaisie(Object.fromEntries(p.variantes.map((v) => [v.id, { avant: v.stock, apres: v.stock }])));
  const fermer = () => setSaisie(null);
  const enregistrer = () => {
    const ecarts = Object.fromEntries(Object.entries(saisie ?? {}).map(([id, s]) => [id, s.apres - s.avant]).filter(([, n]) => n !== 0)) as Record<string, number>;
    if (Object.keys(ecarts).length === 0) fermer();
    else corriger({ p, ecarts }, { onSuccess: fermer });
  };
  return (
    <>
      <Bouton variante="contour" large className="mt-4" onClick={ouvrir}>Corriger le stock</Bouton>
      <Panneau ouvert={saisie !== null} fermer={fermer} titre="Corriger le stock" forme="feuille" pied={<Bouton large enCours={enCours} onClick={enregistrer}>Enregistrer</Bouton>}>
        <p>Pour un arrivage, une pièce abîmée ou une erreur de compte. Cela ne compte pas comme une vente.</p>
        <ul className="mt-2">
          {p.variantes.filter((v) => saisie?.[v.id]).map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-3 border-b border-noir/11 py-3">
              <b className="min-w-0 text-[19px] wrap-break-word">{nomTaille(p, v)}</b>
              <Quantite nom={detailTaille(nomTaille(p, v))} valeur={saisie![v.id]!.apres} changer={(apres) => setSaisie((s) => s && { ...s, [v.id]: { ...s[v.id]!, apres } })} />
            </li>
          ))}
        </ul>
      </Panneau>
    </>
  );
}
