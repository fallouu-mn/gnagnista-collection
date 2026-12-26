import { detailTaille, lienWhatsApp, type ProduitDetail } from '@gnagnista/shared';
import { useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Bouton, BoutonExterne, classes, GroupePuces, Puce, useReduit } from '../../ui';
import { estFini, messageStock } from '../composants/Prix';
import { useReglages } from '../outils';
import { ajouterAuPanier } from '../panier/ajout';
import { noter } from '../visites/visites';
import { choixDeDepart, couleursDe, messagePrevenir, messageRetour, taillesDe } from './choix';

/** Au téléphone, le nom et ses boutons partagent la ligne : les tailles se voient sans défiler. */
const CHOIX = 'cote-musique max-tablette:flex max-tablette:gap-2';
const NOM_CHOIX = 'max-tablette:w-[58px] max-tablette:flex-none max-tablette:pt-2.5';

/** Couleur, taille, stock restant. `children` se place entre le choix et le bouton, qui reste sous le pouce. `feuille` : dans un panneau, qu'il ferme une fois l'article ajouté. */
export function Achat({ produit: p, children, feuille }: { produit: ProduitDetail; children?: ReactNode; feuille?: () => void }) {
  const [choix, setChoix] = useState(() => choixDeDepart(p.variantes));
  const [oubli, setOubli] = useState(false);
  const [ajoute, setAjoute] = useState(false);
  const groupe = useRef<HTMLDivElement>(null);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  const reduit = useReduit();
  const cache = useQueryClient();
  const whatsapp = useReglages()?.whatsapp;
  useEffect(() => () => clearTimeout(minuterie.current), []);

  const couleurs = couleursDe(p.variantes);
  // La vendeuse vient de retirer la couleur choisie : on repart d'une autre.
  const { couleur, taille } = couleurs.some((c) => c.nom === choix.couleur) ? choix : choixDeDepart(p.variantes);
  const tailles = taillesDe(p.variantes, couleur);
  const choisie = tailles.find((v) => v.taille === taille);
  const choisir = (suite: { couleur: string; taille: string | null }) => { setChoix(suite); setOubli(false); setAjoute(false); };
  const changerCouleur = (nom: string) => {
    const siennes = taillesDe(p.variantes, nom);
    choisir({ couleur: nom, taille: siennes.length === 1 ? siennes[0]!.taille : siennes.some((v) => v.taille === taille) ? taille : null });
  };

  const mettreAuPanier = () => {
    if (!choisie) {
      setOubli(true);
      groupe.current!.scrollIntoView({ block: 'center', behavior: reduit ? 'instant' : 'smooth' });
      groupe.current!.querySelector('button')?.focus({ preventScroll: true });
      if (!reduit) groupe.current!.animate([{ transform: 'none' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(7px)' }, { transform: 'none' }], { duration: 320 });
      return;
    }
    if (!ajouterAuPanier(p, choisie, cache, document.querySelector('[data-galerie]'), reduit)) return;
    if (feuille) return feuille();
    setAjoute(true);
    clearTimeout(minuterie.current);
    minuterie.current = setTimeout(() => setAjoute(false), 1300);
  };

  const message = oubli ? 'Choisissez d’abord votre taille' : !choisie ? '' : choisie.stock <= 0 ? 'Épuisé dans cette taille' : messageStock(choisie.stock, p.seuil) ?? '';
  return (
    <>
      {couleurs.length > 1 && (
        <div className={CHOIX}>
          <b className={NOM_CHOIX}>Couleur</b>
          <GroupePuces nom="Couleur" className="une-ligne min-w-0 tablette:mt-2">
            {couleurs.map(({ nom, code }) => (
              <Puce key={nom} active={nom === couleur} onClick={() => changerCouleur(nom)} className="inline-flex items-center gap-2">
                {code && <span aria-hidden="true" style={{ backgroundColor: code }} className="size-4 rounded-full ring-1 ring-noir/25" />}{nom}
              </Puce>
            ))}
          </GroupePuces>
        </div>
      )}
      <div className={CHOIX}>
        <b className={classes(NOM_CHOIX, 'max-tablette:pt-3.5')}>Taille</b>
        <div ref={groupe} role="group" aria-label="Taille" aria-describedby="reste" className="flex min-w-0 flex-wrap gap-1.5 tablette:mt-2 tablette:gap-2.5">
          {tailles.map((v) => (
            <button
              key={v.id} type="button" aria-pressed={v.taille === taille} aria-label={v.stock > 0 ? v.taille : `${v.taille}, épuisé`} onClick={() => choisir({ couleur, taille: v.taille })}
              className={classes('rebond h-[52px] min-w-[50px] rounded-xl border-[1.5px] px-2.5 font-semibold tablette:min-w-[58px] tablette:px-3.5 aria-pressed:border-noir aria-pressed:bg-noir aria-pressed:text-blanc', v.stock > 0 ? 'border-noir bg-blanc' : 'border-inactif-texte/40 bg-blanc text-inactif-texte line-through')}
            >
              {v.taille}
            </button>
          ))}
        </div>
      </div>
      <p id="reste" role="status" className="min-h-[26px] font-semibold text-vif">{message}</p>
      {children}
      <div data-achat={feuille ? undefined : ''} className={feuille ? undefined : 'sticky bottom-[calc(var(--spacing-barre)+env(safe-area-inset-bottom))] z-2 -mx-bord mt-auto bg-blanc px-bord py-3 tablette:bottom-0 tablette:pb-[18px] min-[861px]:mx-0 min-[861px]:px-0'}>
        {estFini(p)
          ? <BoutonExterne variante="noir" large data-prevenir onClick={() => noter('ME_PREVENIR', { produitId: p.id })} href={whatsapp ? lienWhatsApp(whatsapp, messageRetour(p)) : '#'}>Me prévenir de son retour</BoutonExterne>
          : choisie && choisie.stock <= 0
          ? <BoutonExterne variante="noir" large data-prevenir onClick={() => noter('ME_PREVENIR', { produitId: p.id, detail: detailTaille(choisie.taille) })} href={whatsapp ? lienWhatsApp(whatsapp, messagePrevenir(p, choisie)) : '#'}>Me prévenir sur WhatsApp</BoutonExterne>
          : <Bouton large onClick={mettreAuPanier}>{ajoute ? 'Ajouté ✓' : choisie ? 'Ajouter au panier' : 'Choisissez une taille'}</Bouton>}
      </div>
    </>
  );
}
