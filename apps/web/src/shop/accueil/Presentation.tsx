import type { Reglages } from '@gnagnista/shared';
import { BoutonLien } from '../../ui';
import { Faits } from '../apropos/Faits';
import { Portrait } from '../apropos/Portrait';
import { faitsAccueil } from '../apropos/textesApropos';
import { Titre } from '../composants/Titre';

export function Presentation({ reglages }: { reglages: Reglages }) {
  const a = reglages.apropos;
  return (
    <section className="relative overflow-x-clip bg-blanc py-[clamp(72px,9vw,130px)]">
      <div className="page grid items-center gap-[clamp(28px,6vw,90px)] min-[861px]:grid-cols-2">
        <Portrait apropos={a} />
        <div>
          <Titre lignes={['Derrière', 'la collection']} />
          <p className="mt-5 flex flex-wrap items-center gap-x-3.5 gap-y-2 text-xl">
            <b className="leading-[1.55]">{a.nom}</b>{a.titre && <span className="rounded-full bg-noir px-4 py-[5px] text-base font-semibold text-blanc">{a.titre}</span>}
          </p>
          {a.histoire.split(/\n+/).filter(Boolean).map((p) => <p key={p} className="mt-5 max-w-[52ch]">{p}</p>)}
          <Faits faits={faitsAccueil(reglages)} />
          <BoutonLien to="/a-propos" variante="noir" className="mt-[30px]">Découvrir la marque</BoutonLien>
        </div>
      </div>
    </section>
  );
}
