import type { RequestHandler } from 'express';

/**
 * Le numéro de ce que montre la boutique. Il change dès qu'une donnée visible par les clientes change :
 * leurs pages ouvertes le demandent souvent, et ne relisent le reste que s'il a bougé.
 * Gardé en mémoire : le demander ne réveille jamais la base. Un redémarrage donne un numéro neuf, donc une relecture.
 */
export interface Version {
  lire(): number;
  changer(): void;
  /** Un prix montré ne vaut que jusqu'à cette date : la fin ou le début d'une promo. */
  jusqua(date: Date | null): void;
  /** Appelé après chaque changement. */
  ecouter(faire: () => void): void;
}

export function creerVersion(maintenant: () => Date): Version {
  let numero = maintenant().getTime();
  let echeance = Infinity;
  const oreilles: (() => void)[] = [];
  const changer = () => {
    numero += 1;
    oreilles.forEach((faire) => faire());
  };
  return {
    changer,
    lire() {
      if (maintenant().getTime() > echeance) {
        // Les prix relus ensuite donneront la prochaine date.
        echeance = Infinity;
        changer();
      }
      return numero;
    },
    jusqua(date) {
      const t = date?.getTime() ?? 0;
      if (t >= maintenant().getTime()) echeance = Math.min(echeance, t);
    },
    ecouter(faire) { oreilles.push(faire); },
  };
}

/** Ces envois ne changent rien à la boutique. Une commande ne prend une pièce qu'avec « J'ai payé » (`capture`) ou quand la vendeuse la confirme (`statut`). */
const SANS_EFFET = /^\/orders$|\/(login|logout|sign|read|events|envoye|abandon|effacer-cliente|envoi|recue|vue)$/;

/**
 * Chaque lecture dit de quel numéro elle date, pris avant de lire la base : un changement fait pendant la lecture se voit donc à la demande suivante.
 * Chaque écriture change le numéro juste avant sa réponse : quand la vendeuse lit « Enregistré », c'est déjà fait. Une route ajoutée plus tard en profite sans rien faire.
 */
export const suivreVersion = (version: Version): RequestHandler => (req, res, suite) => {
  if (req.method === 'GET') res.set('X-Version', String(version.lire()));
  else if (!SANS_EFFET.test(req.path)) {
    const finir = res.end.bind(res) as (...a: unknown[]) => typeof res;
    // `end` part même si la vendeuse a perdu le réseau entre-temps. Une panne (500) a pu arriver après l'écriture : elle compte aussi. Un refus n'a rien écrit.
    res.end = ((...a: unknown[]) => {
      if (res.statusCode < 400 || res.statusCode >= 500) version.changer();
      return finir(...a);
    }) as typeof res.end;
  }
  suite();
};
