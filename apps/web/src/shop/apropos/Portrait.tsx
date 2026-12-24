import type { Apropos } from '@gnagnista/shared';
import { entree } from '../composants/entree';

/** Son portrait dans une arche, sous la couronne. Sans photo, le logo prend sa place. */
export function Portrait({ apropos: a }: { apropos: Apropos }) {
  return (
    <div ref={entree} className="relative w-full max-w-[520px] justify-self-center pt-[clamp(54px,7vw,92px)]">
      <div className="absolute inset-x-0 top-0 z-2 flex justify-center"><img src="/marque/couronne.webp" alt="" className="couronne w-[36%]" /></div>
      <div className="relative grid aspect-4/5 w-full place-items-center overflow-clip rounded-t-full bg-tendre">
        {a.photo
          ? <img data-profondeur=".07" src={a.photo} alt={`${a.nom}, fondatrice de Gnagnista Collection`} loading="lazy" className="absolute inset-0 size-full scale-112 object-cover" />
          : <img src="/marque/logo.webp" alt="" loading="lazy" className="w-[66%] mix-blend-multiply" />}
      </div>
    </div>
  );
}
