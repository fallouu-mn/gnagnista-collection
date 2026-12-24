import { useReglages } from '../outils';
import { ADeux } from './ADeux';
import { Avis } from './Avis';
import { Categories } from './Categories';
import { EnPromo } from './EnPromo';
import { Etapes } from './Etapes';
import { Nouveautes } from './Nouveautes';
import { Ouverture } from './Ouverture';
import { Presentation } from './Presentation';

export function Accueil() {
  const reglages = useReglages();
  const videos = reglages?.accueil.videos;
  return (
    <>
      <title>Gnagnista Collection</title>
      <Ouverture accueil={reglages?.accueil} />
      <EnPromo video={(videos?.[1] ?? videos?.[0])?.id} />
      <Nouveautes />
      <ADeux />
      <Categories />
      {reglages && <><Presentation reglages={reglages} /><Etapes reglages={reglages} /></>}
      <Avis />
    </>
  );
}
