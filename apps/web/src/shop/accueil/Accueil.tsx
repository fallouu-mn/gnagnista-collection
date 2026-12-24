import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { requetes } from '../../donnees/requetes';
import { classes } from '../../ui';
import { useRideau } from '../cadre/etatRideau';
import { useReglages } from '../outils';
import { Ruban } from '../ruban/Ruban';
import { RubanDefilant } from '../ruban/RubanDefilant';
import { ADeux } from './ADeux';
import { Avis } from './Avis';
import { Categories } from './Categories';
import { EnPromo } from './EnPromo';
import { Etapes } from './Etapes';
import { Nouveautes } from './Nouveautes';
import { Ouverture } from './Ouverture';
import { Presentation } from './Presentation';

const PARTIES = 3;
/** Première arrivée : sous le rideau, l'accueil se pose morceau par morceau. D'un seul bloc, un petit téléphone resterait figé. */
function useParties(): number {
  const [parties, setParties] = useState(() => (useRideau.getState().etat === 'baisse' ? 0 : PARTIES));
  useEffect(() => {
    if (parties === PARTIES) return;
    const minuterie = setTimeout(() => setParties(parties + 1), 60);
    return () => clearTimeout(minuterie);
  }, [parties]);
  return parties;
}

export function Accueil() {
  // Les promos d'abord : arrivées après la suite, elles la pousseraient vers le bas.
  const promosAttendues = useQuery(requetes.produits({ promo: true })).isPending;
  const pose = useParties();
  const parties = promosAttendues ? Math.min(pose, 1) : pose;
  const reglages = useReglages();
  const videos = reglages?.accueil.videos;
  return (
    // Tant que tout n'est pas posé, le pied de page reste sous l'écran.
    <div className={classes('relative', parties < PARTIES && 'min-h-[200svh]')}>
      <title>Gnagnista Collection</title>
      <Ouverture accueil={reglages?.accueil} />
      {parties > 0 && <>
        {reglages && <RubanDefilant reglages={reglages} />}
        <EnPromo video={(videos?.[1] ?? videos?.[0])?.id} />
      </>}
      {/* Avant les sections, pour passer dessous. Il se mesure une fois tout en place. */}
      {parties > 2 && <Ruban />}
      {parties > 1 && <>
        <Nouveautes />
        <ADeux />
      </>}
      {parties > 2 && <>
        <Categories />
        {reglages && <><Presentation reglages={reglages} /><Etapes reglages={reglages} /></>}
        <Avis />
      </>}
    </div>
  );
}
