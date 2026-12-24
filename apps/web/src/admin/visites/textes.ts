import type { VisiteuseDetail, VisiteuseResume } from '@gnagnista/shared';
import { cite } from '../../ui/cite';

export type Periode = 1 | 7 | 30;

/** L'écart avec la période d'avant. Rien tant que celle-ci vaut 0 : il n'y a pas encore de quoi comparer. */
export function ecart(visiteuses: number, precedentes: number, jours: Periode): string | null {
  if (precedentes === 0) return null;
  const avant = jours === 1 ? 'toute la journée d’hier' : `les ${jours} jours d’avant`;
  const d = visiteuses - precedentes;
  return d === 0 ? `Autant que ${avant}` : `${Math.abs(d)} de ${d > 0 ? 'plus' : 'moins'} que ${avant}`;
}

/** Les noms que le serveur donne aux provenances. */
export const PROVENANCES = ['TikTok', 'Snapchat', 'WhatsApp', 'Google', 'Instagram', 'Facebook', 'direct', 'Autre'];
export const nomProvenance = (p: string): string => (p === 'direct' ? 'Accès direct' : p === 'Autre' ? 'Autre site' : p);

const APPAREILS: Record<string, string> = { telephone: 'sur téléphone', tablette: 'sur tablette', ordinateur: 'sur ordinateur' };
export const venue = (v: Pick<VisiteuseResume, 'provenance' | 'appareil'>): string => (
  [v.provenance === 'direct' ? 'venue directement' : v.provenance === 'Autre' ? 'venue d’un autre site' : `venue de ${v.provenance}`, APPAREILS[v.appareil]].filter(Boolean).join(', ')
);

const PAGES: Record<string, string> = {
  '/': 'l’accueil', Accueil: 'l’accueil', '/boutique': 'la boutique', Promos: 'les promos', '/a-propos': 'la page À propos',
};
type Evenement = VisiteuseDetail['evenements'][number];

/** Une action en français simple. La commande, elle, devient un lien dans l'écran. */
export function phrase(e: Evenement, premiere: boolean): string {
  const taille = e.detail ? `, ${e.detail.charAt(0).toLowerCase()}${e.detail.slice(1)}` : '';
  const article = e.produit?.nom ?? 'un article retiré depuis';
  switch (e.action) {
    case 'PAGE': {
      const page = PAGES[e.detail ?? ''] ?? (e.detail ? `la page ${e.detail}` : 'une page');
      return premiere ? `Arrive sur ${page}` : `Ouvre ${page}`;
    }
    case 'RECHERCHE': return `Cherche ${cite(e.detail ?? '')}`;
    case 'FILTRE': return e.detail ? `Filtre par ${e.detail.charAt(0).toLowerCase()}${e.detail.slice(1)}` : 'Utilise un filtre';
    case 'PRODUIT_VU': return `Regarde ${article}`;
    case 'PANIER_AJOUT': return `Ajoute ${article}${taille && `${taille},`} au panier`;
    case 'PANIER_RETRAIT': return `Retire ${article}${taille && `${taille},`} du panier`;
    case 'ME_PREVENIR': return `Demande à être prévenue pour ${article}${taille}`;
    case 'PAIEMENT_OUVERT': return 'Ouvre le paiement';
    case 'WHATSAPP_OUVERT': return 'Ouvre WhatsApp';
    default: return 'Fait une autre action';
  }
}
