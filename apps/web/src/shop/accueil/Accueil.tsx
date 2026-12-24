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

export function Accueil() {
  const reglages = useReglages();
  const videos = reglages?.accueil.videos;
  return (
    <div className="relative">
      <title>Gnagnista Collection</title>
      <Ouverture accueil={reglages?.accueil} />
      {reglages && <RubanDefilant reglages={reglages} />}
      <EnPromo video={(videos?.[1] ?? videos?.[0])?.id} />
      <Ruban />
      <Nouveautes />
      <ADeux />
      <Categories />
      {reglages && <><Presentation reglages={reglages} /><Etapes reglages={reglages} /></>}
      <Avis />
    </div>
  );
}
