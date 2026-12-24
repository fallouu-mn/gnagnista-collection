import type { Accueil, Apropos, Reglages } from '@gnagnista/shared';
import type { Tx } from '../base';
import type { Contexte } from '../contexte';
import type { SiteSettings } from '../generated/prisma/client';
import { adresseMedia } from '../medias';

const ACCUEIL_VIDE: Accueil = { videos: [], phrases: [] };
const APROPOS_VIDE: Apropos = {
  photo: null, nom: '', titre: '', activite: '', diplome: '', histoire: '', lancement: '',
  ville: '', zones: '', delai: '', fraisLivraison: '', retrait: '', echanges: '', horaires: '',
};

export type ReglagesLus = Omit<SiteSettings, 'accueil' | 'apropos'> & { accueil: Accueil; apropos: Apropos };

/** La seule ligne de réglages, créée avec ses valeurs par défaut si elle manque. */
export async function lireReglages(base: Tx): Promise<ReglagesLus> {
  const r = await base.siteSettings.findUnique({ where: { id: 1 } })
    ?? await base.siteSettings.upsert({ where: { id: 1 }, update: {}, create: { id: 1 } });
  return { ...r, accueil: { ...ACCUEIL_VIDE, ...(r.accueil as object) }, apropos: { ...APROPOS_VIDE, ...(r.apropos as object) } };
}

export const retraitPropose = (a: Apropos) => (a.retrait && a.ville ? { ville: a.ville } : null);

/** Ce que tout le monde peut lire. Aucun réglage de paiement ici. */
export async function reglagesPublics({ base, config }: Contexte): Promise<Reglages> {
  const r = await lireReglages(base);
  return {
    whatsapp: r.numeroWhatsapp,
    reseaux: { tiktok: r.tiktok, snapchat: r.snapchat },
    retrait: retraitPropose(r.apropos),
    accueil: {
      phrases: r.accueil.phrases,
      videos: r.accueil.videos.map((v) => ({ id: adresseMedia(config, v.id, 'video'), affiche: v.affiche && adresseMedia(config, v.affiche), lien: v.lien })),
    },
    apropos: { ...r.apropos, photo: r.apropos.photo && adresseMedia(config, r.apropos.photo) },
  };
}
