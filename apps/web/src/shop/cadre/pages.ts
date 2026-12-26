import { auRepos } from '../outils';

/** Chaque page de la boutique est un fichier à part : la première visite ne charge que la sienne. */
export const PAGES = {
  accueil: () => import('../accueil/Accueil'),
  catalogue: () => import('../catalogue/Catalogue'),
  produit: () => import('../produit/Produit'),
  apropos: () => import('../apropos/APropos'),
  conditions: () => import('../conditions/Conditions'),
  introuvable: () => import('./Introuvable'),
};
export const chargerPanier = () => import('../panier/Panier');
export const chargerLecteur = () => import('../videos/Lecteur');
export const chargerCommande = () => import('../commande/PanneauCommande');

/** Une fois la page posée, les autres arrivent une par une, quand le téléphone a un moment : on change de page sans attendre, même si le réseau tombe. Rend de quoi arrêter. */
export function preparerLaSuite(): () => void {
  const suite = [PAGES.produit, PAGES.catalogue, PAGES.accueil, PAGES.apropos, PAGES.conditions, PAGES.introuvable];
  let annuler = () => {};
  let fini = false;
  const suivante = () => {
    const page = suite.shift();
    if (!page || fini) return;
    // Un échec ne se voit pas : la page se redemande si on y va.
    void page().then(() => {}, () => {}).then(() => { if (!fini) annuler = auRepos(suivante); });
  };
  const minuterie = setTimeout(suivante, 2000);
  return () => { fini = true; clearTimeout(minuterie); annuler(); };
}
