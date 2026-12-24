import { detailTaille } from '@gnagnista/shared';
import { type KeyboardEvent, useState } from 'react';
import { Bouton, Champ, classes, GroupePuces, Puce, toast } from '../../ui';
import { BoutonSupprimer } from '../composants/BoutonSupprimer';
import { MessageErreur } from '../composants/MessageErreur';
import { LIEN } from '../composants/Page';
import { Quantite } from '../composants/Quantite';
import { avecStock, basculerTaille, type CouleurFiche, type Fiche, gardees, memeTaille, nouvelleCouleur, PROPOSEES, stockAffiche, type Stocks } from './modele';

interface Props { fiche: Fiche; changer: (f: (avant: Fiche) => Partial<Fiche>) => void; stocks: Stocks; erreur?: string }

export function EtapeTailles({ fiche: f, changer, stocks, erreur }: Props) {
  // Une seule couleur sans nom : on n'en parle pas, l'écran reste simple.
  const simple = f.couleurs.length === 1 && !f.couleurs[0]!.couleur;
  const [nommer, setNommer] = useState(!simple);
  const poser = (cle: string, faire: (c: CouleurFiche) => CouleurFiche) => changer(({ couleurs }) => ({ couleurs: couleurs.map((c) => (c.cle === cle ? faire(c) : c)) }));

  const ajouter = () => {
    setNommer(true);
    changer(({ couleurs }) => ({ couleurs: [...couleurs, nouvelleCouleur(gardees(couleurs[0]!).map((t) => t.taille))] }));
  };
  const retirer = (c: CouleurFiche, rang: number) => {
    changer(({ couleurs }) => ({ couleurs: couleurs.filter((x) => x.cle !== c.cle) }));
    toast({ texte: `${c.couleur || 'Couleur'} retirée`, annuler: () => changer(({ couleurs }) => ({ couleurs: [...couleurs.slice(0, rang), c, ...couleurs.slice(rang)] })) });
  };

  return (
    <section aria-label="Tailles">
      <h2 className="mt-7 mb-3 text-[26px]">Tailles et stock</h2>
      {f.couleurs.map((c, i) => (
        <Couleur key={c.cle} c={c} nommee={nommer || !simple} stocks={stocks} poser={(faire) => poser(c.cle, faire)} retirer={f.couleurs.length > 1 ? () => retirer(c, i) : undefined} />
      ))}
      <MessageErreur>{erreur}</MessageErreur>
      <div className="mt-5 flex flex-wrap gap-x-7">
        {!nommer && simple && <button type="button" onClick={() => setNommer(true)} className={LIEN}>Préciser la couleur</button>}
        <button type="button" onClick={ajouter} className={LIEN}>Ajouter une autre couleur</button>
      </div>
    </section>
  );
}

function Couleur({ c, nommee, stocks, poser, retirer }: { c: CouleurFiche; nommee: boolean; stocks: Stocks; poser: (f: (c: CouleurFiche) => CouleurFiche) => void; retirer?: () => void }) {
  const [autre, setAutre] = useState('');
  const presentes = gardees(c);
  // Une taille retirée reste proposée : on peut la remettre.
  const proposees = [...PROPOSEES, ...c.tailles.map((t) => t.taille).filter((t) => !PROPOSEES.some((p) => memeTaille(p, t)))];
  const ajouter = () => {
    const taille = autre.trim();
    if (taille && !presentes.some((t) => memeTaille(t.taille, taille))) poser((avant) => basculerTaille(avant, taille));
    setAutre('');
  };
  const surEntree = (e: KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); ajouter(); } };
  const nom = (taille: string) => `${detailTaille(taille)}${c.couleur ? `, ${c.couleur}` : ''}`;
  return (
    <div className="mb-7">
      {nommee && (
        <div className="mb-4 grid grid-cols-[1fr_auto] items-end gap-3">
          <Champ label="Couleur" forme="carre" maxLength={30} placeholder="Bordeaux" autoComplete="off" value={c.couleur} onChange={(e) => poser((avant) => ({ ...avant, couleur: e.target.value }))} />
          <label className="grid gap-1.5 font-semibold">
            Teinte
            <span className={classes('relative grid h-[52px] w-[84px] place-items-center rounded-champ border-[1.5px] has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-vif', c.codeCouleur ? 'border-noir' : 'border-dashed border-ruban')} style={{ background: c.codeCouleur ?? undefined }}>
              {!c.codeCouleur && <span aria-hidden="true" className="text-note">Choisir</span>}
              <input type="color" value={c.codeCouleur ?? '#ffffff'} onChange={(e) => poser((avant) => ({ ...avant, codeCouleur: e.target.value }))} className="absolute inset-0 size-full cursor-pointer opacity-0" />
            </span>
          </label>
        </div>
      )}
      <GroupePuces nom={c.couleur ? `Tailles, ${c.couleur}` : 'Tailles'}>
        {proposees.map((t) => <Puce key={t} active={presentes.some((x) => memeTaille(x.taille, t))} onClick={() => poser((avant) => basculerTaille(avant, t))} className="min-h-[48px]">{t}</Puce>)}
      </GroupePuces>
      <div className="mt-4 grid grid-cols-[1fr_auto] items-end gap-3">
        <Champ label="Une autre taille" forme="carre" maxLength={20} placeholder="38" autoComplete="off" value={autre} onChange={(e) => setAutre(e.target.value)} onKeyDown={surEntree} onBlur={ajouter} />
        <Bouton variante="noir" onClick={ajouter}>Ajouter</Bouton>
      </div>
      {presentes.length === 0 ? <p className="mt-5">Touchez une taille pour commencer.</p> : (
        <ul className="mt-4">
          {presentes.map((t) => (
            <li key={t.cle} className="flex items-center gap-3 border-b border-noir/11 py-3">
              <b className="min-w-0 flex-1 text-[19px] wrap-break-word">{t.taille}</b>
              <Quantite nom={nom(t.taille)} valeur={stockAffiche(t, stocks)} changer={(n) => poser((avant) => ({ ...avant, tailles: avant.tailles.map((x) => (x.cle === t.cle ? avecStock(x, n, stocks) : x)) }))} />
            </li>
          ))}
        </ul>
      )}
      {retirer && <BoutonSupprimer onClick={retirer}>Retirer cette couleur</BoutonSupprimer>}
    </div>
  );
}
