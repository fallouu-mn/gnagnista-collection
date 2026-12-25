import { BoutonLien } from '../../ui';
import { Titre } from '../composants/Titre';
import { DessinPerdu, PageVide } from '../dessins/Dessins';

export function Introuvable() {
  return (
    <section className="page min-h-[80svh] pt-[calc(12px+clamp(34px,5vw,70px))] pb-[90px] tablette:pt-[clamp(34px,5vw,70px)]">
      <title>Page introuvable | Gnagnista Collection</title>
      <Titre niveau="h1" lignes={['Page introuvable']} className="text-geant" />
      <PageVide dessin={<DessinPerdu className="h-[150px]" />} className="mt-9" suite={<BoutonLien to="/boutique">Revenir à la boutique</BoutonLien>}>Cette adresse ne mène nulle part.</PageVide>
    </section>
  );
}
