import { Catalogue } from './catalogue/Catalogue';

export { Introuvable } from './cadre/Introuvable';
export { Accueil } from './accueil/Accueil';
export { APropos } from './apropos/APropos';
export { Conditions } from './conditions/Conditions';
export { Produit } from './produit/Produit';

export const Boutique = () => <Catalogue key="boutique" titre="Boutique" promo={false} />;
export const Promos = () => <Catalogue key="promos" titre="Promos" promo />;
