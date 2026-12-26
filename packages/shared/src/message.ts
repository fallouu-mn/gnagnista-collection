import type { CommandeAdmin } from './contrat';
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

/** Vrai tant que la cliente n'a pas dit si son message WhatsApp est parti. Une fois la commande confirmée ou annulée, la question ne se pose plus. */
export const envoiIncertain = (c: Pick<CommandeAdmin, 'statut' | 'envoiConfirme'>): boolean => !c.envoiConfirme && (c.statut === 'NOUVELLE' || c.statut === 'A_VERIFIER');

/** Ce que la vendeuse écrit à la cliente depuis une commande. `vendeuse` : son prénom, ou vide. */
export function messageVendeuse(c: Pick<CommandeAdmin, 'reference' | 'prenom' | 'total' | 'statut' | 'paiement' | 'envoiConfirme'>, vendeuse: string): string {
  const commande = `commande *${c.reference}*, de ${fcfa(c.total)}`;
  const par = c.paiement ? ` par ${NOM_MOYEN[c.paiement]}` : '';
  const suite = c.statut === 'PAIEMENT_ATTENDU' ? `Votre ${commande}, attend votre paiement${par}. Avez-vous besoin d’aide ? Si vous avez déjà payé, envoyez-moi la capture ici.`
    : !envoiIncertain(c) ? `Je vous écris au sujet de votre ${commande}.`
    : c.statut === 'A_VERIFIER' ? `Vous avez indiqué avoir payé${par} votre ${commande}. Pouvez-vous m’envoyer la capture ici ?`
    : `J’ai bien reçu votre ${commande}, sur le site, mais pas votre message WhatsApp. Voulez-vous toujours ces articles ?`;
  return `Bonjour ${net(c.prenom ?? '')}, ${vendeuse ? `c’est ${net(vendeuse)}, de` : 'ici'} Gnagnista Collection.\n\n${suite}`;
}

/** Sous une vidéo sans article lié. */
export const messageVideo = (v: { titre: string; url: string }): string =>
  `Bonjour Gnagnista Collection, j’ai vu cette vidéo sur votre site${v.titre ? ` : *${net(v.titre)}*` : ''}.\n${v.url}\n\nCet article est-il disponible ?`;

/** Numéro au format international, chiffres seulement : 221783655983. */
export function lienWhatsApp(numero: string, message?: string): string {
  const chiffres = numero.replace(/\D/g, '');
  return `https://wa.me/${chiffres}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}
