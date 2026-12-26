import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { requetes } from '../../donnees/requetes';
import { classes, placeGardee } from '../../ui';
import { useParties } from '../cadre/arrivee';
import { tenirLaPlace } from '../cadre/garderLaPlace';
import { useReglages } from '../outils';
import { Ruban } from '../ruban/Ruban';
import { RubanDefilant } from '../ruban/RubanDefilant';
import { NouveautesEnVideo } from '../videos/Vignettes';
import { ADeux } from './ADeux';
import { Avis } from './Avis';
import { Categories } from './Categories';
import { EnPromo } from './EnPromo';
import { Etapes } from './Etapes';
import { Nouveautes } from './Nouveautes';
import { Ouverture } from './Ouverture';
import { Presentation } from './Presentation';

const PARTIES = 7;

export function Accueil() {
  // Les promos d'abord : arrivées après la suite, elles la pousseraient vers le bas.
  const promosAttendues = useQuery(requetes.produits({ promo: true })).isPending;
  const parties = useParties(PARTIES, promosAttendues ? 2 : PARTIES);
  const reglages = useReglages();
  // Au retour, la cliente retrouve sa place. Après une actualisation, la page est encore trop courte : c'est la place gardée qui compte.
  const gardee = placeGardee(useLocation());
  const retour = useRef(promosAttendues ? gardee : null);
  useEffect(() => {
    const place = retour.current ?? scrollY;
    return place ? tenirLaPlace(place) : undefined;
  }, []);
  return (
    // Tant que tout n'est pas posé, le pied de page reste sous l'écran.
    <div className={classes('relative', parties < PARTIES && 'min-h-[200svh]')}>
      <title>Gnagnista Collection</title>
      <Ouverture accueil={reglages?.accueil} texte={parties > 0} />
      {parties > 1 && <>
        {reglages && <RubanDefilant reglages={reglages} />}
        <EnPromo />
      </>}
      {/* Avant les sections, pour passer dessous. Il se mesure une fois tout en place. */}
      {parties > 6 && <Ruban />}
      {parties > 2 && <Nouveautes />}
      {parties > 3 && <><NouveautesEnVideo /><ADeux /></>}
      {parties > 4 && <Categories />}
      {parties > 5 && <>
        {reglages && <><Presentation reglages={reglages} /><Etapes reglages={reglages} /></>}
        <Avis />
      </>}
    </div>
  );
}
