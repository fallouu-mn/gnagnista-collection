import { createHmac, randomBytes } from 'node:crypto';
import type { Request } from 'express';
import { ErreurApi } from './erreurs';

const MINUTE = 60_000;

/** Compte les essais en mémoire : rien n'est écrit, et tout s'oublie à la fin de la fenêtre ou au redémarrage. */
export class Limiteur {
  private essais = new Map<string, { nombre: number; fin: number }>();

  constructor(private max: number, private duree: number, private maintenant: () => Date, private message: string) {}

  /** Compte un essai, ou refuse avec 429. */
  prendre(cle: string): void {
    const t = this.maintenant().getTime();
    if (this.essais.size > 5000) for (const [c, e] of this.essais) if (e.fin <= t) this.essais.delete(c);
    let e = this.essais.get(cle);
    if (!e || e.fin <= t) this.essais.set(cle, (e = { nombre: 0, fin: t + this.duree }));
    if (e.nombre >= this.max) {
      throw new ErreurApi(429, 'TROP_DE_DEMANDES', this.message, { entetes: { 'Retry-After': String(Math.ceil((e.fin - t) / 1000)) } });
    }
    e.nombre++;
  }

  /** L'essai ne comptait pas : commande refusée, ou mot de passe juste. */
  rendre(cle: string): void {
    const e = this.essais.get(cle);
    if (e) e.nombre = Math.max(0, e.nombre - 1);
  }

  oublier(cle: string): void {
    this.essais.delete(cle);
  }
}

export function creerLimites(maintenant: () => Date) {
  const motDePasse = 'Trop d’essais. Attendez un quart d’heure, puis réessayez.';
  const commande = 'Vous avez déjà envoyé plusieurs commandes. Réessayez dans une heure, ou écrivez-nous sur WhatsApp.';
  return {
    connexion: new Limiteur(5, 15 * MINUTE, maintenant, motDePasse),
    motDePasse: new Limiteur(5, 15 * MINUTE, maintenant, motDePasse),
    commande: new Limiteur(10, 60 * MINUTE, maintenant, commande),
    /** Plusieurs clientes d'un même opérateur mobile partagent souvent une adresse : cette limite est plus large. */
    commandeAdresse: new Limiteur(60, 60 * MINUTE, maintenant, commande),
    evenements: new Limiteur(120, MINUTE, maintenant, 'Trop de demandes. Réessayez dans une minute.'),
  };
}
export type Limites = ReturnType<typeof creerLimites>;

const sel = randomBytes(32);
const empreinte = (texte: string) => createHmac('sha256', sel).update(texte).digest('base64url');

/** L'adresse IP n'est jamais gardée : seulement une empreinte au sel changé à chaque démarrage, en mémoire. */
export const cleAdresse = (req: Request) => empreinte(req.ip ?? '');
export const cleAppareil = (req: Request) => empreinte(`${req.ip ?? ''}|${req.get('user-agent') ?? ''}`);
