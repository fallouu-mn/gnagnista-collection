import { fcfa, nombre, total } from './prix';
import { NOM_MOYEN, type Moyen } from './paiement';
import { numeroAffiche } from './telephone';

export interface LigneMessage {
  nom: string;
  taille: string;
  couleur?: string | null;
  promo: boolean;
  quantite: number;
  prixUnitaire: number;
  url: string;
}

export interface CommandeMessage {
  reference: string;
  prenom: string;
  /** Absent des commandes passées avant qu'il soit demandé. */
  telephone: string | null;
  livraison: { mode: 'LIVRAISON'; quartier: string } | { mode: 'RETRAIT'; ville: string };
  lignes: LigneMessage[];
  /** Renseigné seulement quand la cliente dit avoir payé. */
  payePar?: Moyen | null;
}

/** WhatsApp met en gras ce qui est entre astérisques : on les retire des textes saisis. */
const net = (texte: string) => texte.replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim();

/** "M" devient "taille M", et "Taille unique" devient "taille unique" : jamais "taille Taille unique". À utiliser au milieu d'une phrase. */
export function detailTaille(taille: string): string {
  const t = taille.trim();
  return /^tailles?\b/i.test(t) ? t.replace(/^t/i, 't') : `taille ${t}`;
}

export function messageCommande(c: CommandeMessage): string {
  const articles = c.lignes.map((l, i) => {
    const details = [net(l.nom), detailTaille(net(l.taille)), l.couleur ? net(l.couleur) : ''].filter(Boolean).join(', ');
    return `${i + 1}. ${details}${l.promo ? ' (promo)' : ''}\n   ${l.quantite} x ${nombre(l.prixUnitaire)} = ${fcfa(l.quantite * l.prixUnitaire)}\n   ${l.url}`;
  });
  const lieu = c.livraison.mode === 'RETRAIT'
    ? `Retrait sur place, à ${net(c.livraison.ville)}`
    : `Livraison à : ${net(c.livraison.quartier)}`;
  return [
    'Bonjour Gnagnista Collection, je souhaite commander :',
    `*Commande ${c.reference}*`,
    ...articles,
    `*Total : ${fcfa(total(c.lignes))}* (hors livraison)` +
      (c.payePar ? `\n*Payé par ${NOM_MOYEN[c.payePar]}*, je vous envoie la capture juste après.` : ''),
    `Prénom : ${net(c.prenom)}\n${c.telephone ? `Téléphone : ${numeroAffiche(c.telephone)}\n` : ''}${lieu}`,
  ].join('\n\n');
}

/** Numéro au format international, chiffres seulement : 221783655983. */
export function lienWhatsApp(numero: string, message?: string): string {
  const chiffres = numero.replace(/\D/g, '');
  return `https://wa.me/${chiffres}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}
