import { detailTaille, fcfa, type ProduitDetail, type Variante } from '@gnagnista/shared';
import type { QueryClient } from '@tanstack/react-query';
import { toast } from '../../ui';
import { virguleTaille } from '../composants/textes';
import { memoire } from '../outils';
import { noter } from '../visites/visites';
import { totalConnu } from './lignes';
import { ajouter, ouvrirPanier, usePanier, useSac } from './store';

/** Tout ce qui se passe quand on touche « Ajouter au panier ». Rend faux si le stock est déjà dans le panier. */
export function ajouterAuPanier(p: ProduitDetail, v: Variante, cache: QueryClient, depuis: Element | null, reduit: boolean): boolean {
  const quantite = ajouter(p.slug, v.id, v.stock, p.prixActif);
  const image = p.photos[0]?.url;
  const voir = { texte: 'Voir le panier', faire: ouvrirPanier };
  if (quantite === null) {
    toast({ texte: `Vous avez déjà tout le stock${virguleTaille(v.taille).replace(',', ' en')}`, image, action: voir, cle: `ajout-${v.id}` });
    return false;
  }
  noter('PANIER_AJOUT', { produitId: p.id, detail: detailTaille(v.taille) });
  const total = totalConnu(cache);
  const suite = () => {
    // Pendant le vol, la cliente a pu retirer l'article : ce message serait faux, et prendrait la place d'« Annuler ».
    if (usePanier.getState().lignes.find((l) => l.varianteId === v.id)?.quantite !== quantite) return;
    cocher();
    toast({
      cle: `ajout-${v.id}`, image, action: voir, detail: total === null ? undefined : `Total : ${fcfa(total)}`,
      texte: quantite > 1 ? `${p.nom}, quantité : ${quantite}`
        : v.stock === 1 ? `Vous avez pris la dernière pièce${virguleTaille(v.taille).replace(',', ' en')}`
          : `${p.nom}${virguleTaille(v.taille)}${virguleTaille(v.taille) && ','} est dans votre panier`,
    });
  };
  // Une seule fois dans la vie de l'appareil : ensuite, la coche et le message suffisent.
  const sac = [...document.querySelectorAll('[data-sac]')].find((e) => e.getClientRects().length > 0);
  if (reduit || !image || !depuis || !sac || memoire.lire('gc-vol')) suite();
  else {
    memoire.ecrire('gc-vol', '1');
    voler(image, depuis.getBoundingClientRect(), sac.getBoundingClientRect(), suite);
  }
  return true;
}

let minuterie: ReturnType<typeof setTimeout>;
function cocher(): void {
  clearTimeout(minuterie);
  useSac.setState({ coche: true });
  minuterie = setTimeout(() => useSac.setState({ coche: false }), 1300);
}

/** La photo file vers l'icône du panier, en se penchant un peu. */
function voler(src: string, de: DOMRect, vers: DOMRect, fini: () => void): void {
  const image = new Image();
  image.src = src;
  image.alt = '';
  image.className = 'pointer-events-none fixed z-85 h-60 w-[180px] max-w-none object-cover';
  const x = de.left + de.width / 2 - 90;
  // La galerie peut être sortie par le haut : on part toujours de l'écran.
  const y = Math.max(80, de.top + 60);
  image.style.left = `${x}px`;
  image.style.top = `${y}px`;
  document.body.append(image);
  const dx = vers.left + vers.width / 2 - x - 90;
  const dy = vers.top + vers.height / 2 - y - 120;
  const vol = image.animate(
    [{ transform: 'none' }, { transform: `translate(${dx * 0.45}px, ${dy * 0.2 - 50}px) scale(.7) rotate(5deg)`, offset: 0.4 }, { transform: `translate(${dx}px, ${dy}px) scale(.08)` }],
    { duration: 720, easing: 'cubic-bezier(.5,0,.3,1)' },
  );
  vol.onfinish = vol.oncancel = () => { image.remove(); fini(); };
}
