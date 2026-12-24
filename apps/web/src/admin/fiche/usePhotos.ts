import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ErreurAffichable } from '../../donnees/transport';
import { toast } from '../../ui';
import { envoyerMedia } from '../medias/envoyer';
import { reduirePhoto } from '../medias/reduire';
import { reserve } from '../medias/reserve';
import { type PhotoFiche, PHOTOS_MAX } from './modele';

export type Envoi = { etat: 'prepare' | 'attente' | 'erreur' } | { etat: 'envoi'; part: number };
/** Deux à la fois : au-delà, une connexion 4G faible fait tout échouer. */
const EN_MEME_TEMPS = 2;

async function rouvrir(cles: string[]): Promise<Record<string, string>> {
  const images: Record<string, string> = {};
  for (const cle of cles) {
    const photo = await reserve.lire(cle);
    if (photo) images[cle] = URL.createObjectURL(photo);
  }
  return images;
}

/** Réduit puis envoie les photos pendant que la vendeuse remplit la suite. Une photo déjà envoyée n'a plus d'entrée dans `envois`. */
export function usePhotos(photos: PhotoFiche[], changer: (f: (avant: PhotoFiche[]) => PhotoFiche[]) => void) {
  const [envois, setEnvois] = useState<Record<string, Envoi>>({});
  /** Images lues sur l'appareil : on les voit avant l'envoi, sans les retélécharger après. */
  const [apercus, setApercus] = useState<Record<string, string>>({});
  const file = useRef<string[]>([]);
  const actifs = useRef(0);
  const arret = useRef<AbortController>(null);

  const noter = (cle: string, e: Envoi | null) => setEnvois(({ [cle]: _avant, ...reste }) => (e ? { ...reste, [cle]: e } : reste));
  const oublier = (cle: string) => { noter(cle, null); changer((l) => l.filter((p) => p.cle !== cle)); };

  const avancer = (signal: AbortSignal) => {
    while (actifs.current < EN_MEME_TEMPS && file.current.length) void traiter(file.current.shift()!, signal);
  };
  const traiter = async (cle: string, signal: AbortSignal) => {
    actifs.current += 1;
    try {
      const photo = await reserve.lire(cle);
      signal.throwIfAborted();
      if (!photo) {
        oublier(cle);
        toast({ texte: 'Une photo n’a pas pu être gardée. Ajoutez-la de nouveau.', erreur: true });
        return;
      }
      noter(cle, { etat: 'envoi', part: 0 });
      const { cloudinaryId, url } = await envoyerMedia(photo, 'image', { signal, progres: (part) => { if (!signal.aborted) noter(cle, { etat: 'envoi', part }); } });
      signal.throwIfAborted();
      changer((l) => l.map((p) => (p.cle === cle ? { ...p, cloudinaryId, url } : p)));
      noter(cle, null);
    } catch (e) {
      if (signal.aborted) return;
      noter(cle, { etat: 'erreur' });
      if (!(e instanceof ErreurAffichable)) console.warn('Envoi de photo interrompu', e);
    } finally {
      // Après un arrêt, le compteur appartient déjà à l'ouverture suivante.
      if (!signal.aborted) {
        actifs.current -= 1;
        avancer(signal);
      }
    }
  };
  const mettreEnFile = (cles: string[]) => {
    for (const cle of cles) if (!file.current.includes(cle)) file.current.push(cle);
    setEnvois((avant) => ({ ...avant, ...Object.fromEntries(cles.map((cle) => [cle, { etat: 'attente' } as const])) }));
    if (arret.current) avancer(arret.current.signal);
  };

  // Au retour d'un brouillon : les images de la page précédente se rouvrent, et les envois coupés repartent.
  const locales = useEffectEvent(() => photos.filter((p) => p.cloudinaryId === null || p.cloudinaryId.startsWith('blob:')).map((p) => p.cle));
  const reprendre = useEffectEvent((cles: string[], images: Record<string, string>) => {
    setApercus((avant) => ({ ...avant, ...images }));
    changer((l) => l.map((p) => (cles.includes(p.cle) ? { ...p, cloudinaryId: null, url: '' } : p)));
    mettreEnFile(cles);
  });
  const enErreur = Object.entries(envois).filter(([, e]) => e.etat === 'erreur').map(([cle]) => cle);
  const auRetourDuReseau = useEffectEvent(() => { if (enErreur.length) mettreEnFile(enErreur); });
  useEffect(() => {
    const c = new AbortController();
    arret.current = c;
    file.current = [];
    actifs.current = 0;
    const cles = locales();
    if (cles.length) void rouvrir(cles).then((images) => { if (!c.signal.aborted) reprendre(cles, images); });
    addEventListener('online', auRetourDuReseau, { signal: c.signal });
    return () => c.abort();
  }, []);

  const voir = (p: PhotoFiche): string => apercus[p.cle] ?? p.url;

  const ajouter = async (fichiers: File[]) => {
    const place = PHOTOS_MAX - photos.length;
    if (fichiers.length > place) toast({ texte: `${PHOTOS_MAX} photos au plus`, detail: 'Les premières ont été gardées' });
    const nouvelles = fichiers.slice(0, place).map((fichier) => ({ fichier, cle: crypto.randomUUID() }));
    // Les places apparaissent tout de suite, dans l'ordre choisi.
    changer((l) => [...l, ...nouvelles.map(({ cle }) => ({ cle, cloudinaryId: null, url: '' }))]);
    for (const { cle } of nouvelles) noter(cle, { etat: 'prepare' });
    // L'une après l'autre : décoder huit photos ensemble bloquerait un petit téléphone.
    for (const { fichier, cle } of nouvelles) {
      try {
        const photo = await reduirePhoto(fichier);
        await reserve.garder(cle, photo);
        const url = URL.createObjectURL(photo);
        setApercus((avant) => ({ ...avant, [cle]: url }));
        mettreEnFile([cle]);
      } catch {
        oublier(cle);
        toast({ texte: 'Cette image ne s’ouvre pas', detail: 'Essayez une photo JPG ou PNG.', erreur: true });
      }
    }
  };

  const retirer = (cle: string) => {
    const place = photos.findIndex((p) => p.cle === cle);
    const photo = photos[place];
    if (!photo) return;
    file.current = file.current.filter((c) => c !== cle);
    oublier(cle);
    toast({
      texte: 'Photo retirée', image: voir(photo) || undefined,
      annuler: () => {
        changer((l) => (l.some((p) => p.cle === cle) ? l : [...l.slice(0, place), photo, ...l.slice(place)]));
        if (!photo.cloudinaryId) mettreEnFile([cle]);
      },
    });
  };

  const attendues = photos.filter((p) => !p.cloudinaryId);
  const pretes = attendues.length === 0;
  // Plus rien ne bouge, et au moins une photo n'est pas partie.
  const bloquees = !pretes && attendues.every((p) => envois[p.cle]?.etat === 'erreur');
  const enAttente = useRef<((toutes: boolean) => void)[]>([]);
  useEffect(() => {
    if (pretes || bloquees) for (const repondre of enAttente.current.splice(0)) repondre(pretes);
  }, [pretes, bloquees]);

  return {
    envois, voir, ajouter, retirer, reessayer: (cle: string) => mettreEnFile([cle]), pretes,
    /** Répond quand les envois sont finis : vrai si toutes les photos sont arrivées. */
    attendre: (): Promise<boolean> => (pretes || bloquees ? Promise.resolve(pretes) : new Promise((ok) => { enAttente.current.push(ok); })),
  };
}
export type Photos = ReturnType<typeof usePhotos>;
