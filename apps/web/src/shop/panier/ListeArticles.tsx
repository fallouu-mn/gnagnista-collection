import { detailTaille, fcfa } from '@gnagnista/shared';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Link } from 'react-router';
import { Compteur, DOUX, FONDU, toast } from '../../ui';
import { virguleTaille } from '../composants/textes';
import { noter } from '../visites/visites';
import type { LigneComplete, PanierLu } from './lignes';
import { changerQuantite, fermerPanier, MAX_QUANTITE, retirer } from './store';

const RETIRER = 'min-h-touche self-end text-note underline';

export function ListeArticles({ panier, notes }: { panier: PanierLu; /** Ce qui vient de changer, par article. */ notes: Record<string, string> }) {
  const reduit = useReducedMotion();
  const enlever = (l: LigneComplete) => {
    const annuler = retirer(l.varianteId);
    noter('PANIER_RETRAIT', { produitId: l.produitId, detail: detailTaille(l.taille) });
    toast({ texte: `${l.nom} retiré du panier`, image: l.photo ?? undefined, annuler });
  };
  return (
    <ul>
      <AnimatePresence initial={false} mode="popLayout">
        {panier.lignes.map((l) => (
          <motion.li key={l.varianteId} layout="position" initial={reduit ? { opacity: 0 } : { x: 70 }} animate={{ x: 0, opacity: 1 }} exit={reduit ? { opacity: 0 } : { x: '-110%' }} transition={reduit ? FONDU : { duration: 0.35, ease: DOUX }} className="grid grid-cols-[84px_1fr_auto] gap-3.5 border-b border-noir/13 bg-blanc py-3.5">
            <Link to={`/produit/${l.slug}`} onClick={fermerPanier} tabIndex={-1} aria-hidden="true">{l.photo && <img src={l.photo} alt="" width="84" height="112" className="aspect-3/4 w-full object-cover" />}</Link>
            <div>
              <Link to={`/produit/${l.slug}`} onClick={fermerPanier} className="font-bold">{l.nom}</Link>
              <div className="text-note text-doux">Taille : {l.taille}{l.couleur && `, ${l.couleur}`}</div>
              <Note ligne={l} note={notes[l.varianteId]} />
              {l.stock > 0 && <div className="mt-2"><Compteur nom={`Quantité, ${l.nom}${virguleTaille(l.taille)}`} valeur={l.quantite} max={Math.min(l.stock, MAX_QUANTITE)} onChange={(q) => (q < 1 ? enlever(l) : changerQuantite(l.varianteId, q))} /></div>}
            </div>
            <div className="flex flex-col justify-between text-right">
              <b className="whitespace-nowrap tabular-nums">{l.stock > 0 && fcfa(l.prixUnitaire * l.quantite)}</b>
              <button type="button" onClick={() => enlever(l)} aria-label={`Retirer ${l.nom}${virguleTaille(l.taille)}`} className={RETIRER}>Retirer</button>
            </div>
          </motion.li>
        ))}
        {panier.disparues.map((l) => (
          <motion.li key={l.varianteId} layout="position" className="flex items-center justify-between gap-4 border-b border-noir/13 py-3.5">
            <span className="font-semibold text-erreur">Un article n’est plus en vente.</span>
            <button type="button" onClick={() => retirer(l.varianteId)} className={RETIRER}>Retirer</button>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}

function Note({ ligne: l, note }: { ligne: LigneComplete; note?: string }) {
  const texte = l.stock <= 0 ? 'Épuisé dans cette taille' : l.quantite < l.voulue ? (l.stock === 1 ? 'Il n’en reste qu’une' : `Il n’en reste que ${l.quantite}`) : note;
  return texte ? <p className="text-note font-semibold text-erreur">{texte}</p> : null;
}
