import type { ADeuxReglage, DuoChoisi, Point } from '@gnagnista/shared';
import { useState } from 'react';
import { toast } from '../../ui';
import { type Photo, usePhoto } from '../medias/usePhoto';

export type Points = [Point, Point];
interface Saisie {
  present: boolean;
  nom: string;
  produits: [string, string];
  /** Les places ne valent que pour la photo où elles ont été choisies : une autre photo repart des places de départ. */
  places: { image: string | null; points: Points | null };
}
export interface DuoSaisi { cle: number; nom: string; produits: [string, string]; photo: Photo; points: Points | null }

const saisie = (d?: DuoChoisi): Saisie => ({ present: !!d, nom: d?.nom ?? '', produits: d?.produits ?? ['', ''], places: { image: d?.photo ?? null, points: d?.points ?? null } });

/** « À porter à deux » : deux places fixes, remplies ou non. Chacune garde sa photo. */
export function useDuos(depart: ADeuxReglage) {
  const [textes, setTextes] = useState({ visible: depart.visible, titre: depart.titre, phrase: depart.phrase });
  const [saisies, setSaisies] = useState(() => [saisie(depart.duos[0]), saisie(depart.duos[1])]);
  const photos = [usePhoto(depart.duos[0]?.photo ?? null), usePhoto(depart.duos[1]?.photo ?? null)];

  const changer = (cle: number, m: Partial<Saisie>) => setSaisies((l) => l.map((s, i) => (i === cle ? { ...s, ...m } : s)));
  const duos: DuoSaisi[] = saisies.flatMap(({ present, nom, produits, places }, cle) => {
    const photo = photos[cle]!;
    return present ? [{ cle, nom, produits, photo, points: places.image === photo.image ? places.points : null }] : [];
  });
  const libre = saisies.findIndex((s) => !s.present);

  return {
    textes, duos,
    ecrire: (m: Partial<typeof textes>) => setTextes((t) => ({ ...t, ...m })),
    nommer: (cle: number, nom: string) => changer(cle, { nom }),
    choisir: (cle: number, produits: [string, string]) => changer(cle, { produits }),
    placer: (cle: number, points: Points | null) => changer(cle, { places: { image: photos[cle]!.image, points } }),
    ajouter: libre < 0 ? undefined : () => { photos[libre]!.retirer(); changer(libre, { ...saisie(), present: true }); },
    retirer: (cle: number) => {
      changer(cle, { present: false });
      toast({ texte: 'Duo retiré', detail: 'Touchez Enregistrer pour le retirer du site', annuler: () => changer(cle, { present: true }) });
    },
    valeur: (): ADeuxReglage => ({
      ...textes, duos: duos.map(({ nom, produits, photo, points }) => ({ nom, produits, photo: photo.valeur, points: photo.valeur ? points : null })),
    }),
    enEnvoi: duos.some((d) => d.photo.envoi?.etat === 'envoi'),
    enErreur: duos.some((d) => d.photo.envoi?.etat === 'erreur'),
  };
}
export type Duos = ReturnType<typeof useDuos>;
