import { useEffect, useRef } from 'react';
import { memoire } from '../outils';
import { useRideau } from './etatRideau';

const DOUX = 'cubic-bezier(.22,1,.36,1)';
const COUCHES = ['l-leaf', 'l-woman', 'l-crown', 'l-text'];

export function Rideau() {
  return useRideau((s) => s.etat) === 'fini' ? null : <Toile />;
}

/** Les feuilles poussent, la silhouette entre, la couronne se pose, puis le rideau monte. */
function Toile() {
  const toile = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rideau = toile.current!;
    const images = [...rideau.querySelectorAll('img')];
    let present = true;
    let minuterie: ReturnType<typeof setTimeout>;
    document.body.style.overflow = 'hidden';

    const lever = () => {
      if (useRideau.getState().etat !== 'baisse') return;
      useRideau.setState({ etat: 'monte' });
      memoire.ecrire('gc-rideau', '1', 'session');
      document.body.style.overflow = '';
      rideau.animate(
        [
          { transform: 'none', borderRadius: '0 0 0 0/0 0 0 0' },
          { borderRadius: '0 0 50% 50%/0 0 18% 18%', offset: 0.45 },
          { transform: 'translateY(-112%)', borderRadius: '0 0 50% 50%/0 0 8% 8%' },
        ],
        { duration: 900, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' },
      ).onfinish = () => useRideau.setState({ etat: 'fini' });
    };
    const jouer = () => {
      if (!present || useRideau.getState().etat !== 'baisse') return;
      const option = (duration: number, delay: number) => ({ duration, delay, easing: DOUX, fill: 'both' as const });
      const [feuilles, silhouette, couronne, nom] = images;
      feuilles!.animate([{ clipPath: 'inset(100% 0 0)', transform: 'translateY(6%)' }, { clipPath: 'inset(0)', transform: 'none' }], option(800, 150));
      silhouette!.animate([{ transform: 'translateX(-42%)', clipPath: 'inset(0 0 0 60%)' }, { transform: 'none', clipPath: 'inset(0)' }], option(850, 250));
      nom!.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], option(700, 650));
      couronne!.animate([{ transform: 'translateY(-90%)' }, { transform: 'translateY(3%)', offset: 0.65 }, { transform: 'none' }], option(600, 850));
      images.forEach((i) => { i.style.visibility = 'visible'; });
      minuterie = setTimeout(lever, 1900);
    };
    // Connexion lente : on attend un peu le logo, jamais longtemps.
    const patience = new Promise((suite) => { setTimeout(suite, 1200); });
    void Promise.race([Promise.allSettled(images.map((i) => i.decode())), patience]).then(jouer);
    rideau.addEventListener('click', lever);
    addEventListener('keydown', lever);
    return () => {
      present = false;
      clearTimeout(minuterie);
      removeEventListener('keydown', lever);
      rideau.removeEventListener('click', lever);
      document.body.style.overflow = '';
    };
  }, []);
  return (
    <div ref={toile} data-testid="rideau" aria-hidden="true" className="satin-ouverture fixed inset-0 z-90 grid cursor-pointer place-items-center shadow-[0_20px_60px_#d8115944]">
      <div className="relative aspect-[944/760] w-[min(70vw,440px,62vh)] before:absolute before:top-1/2 before:left-1/2 before:aspect-square before:w-[132%] before:-translate-1/2 before:rounded-full before:bg-blanc">
        {COUCHES.map((c) => <img key={c} src={`/marque/${c}.webp`} alt="" className="invisible absolute inset-0 size-full object-contain" />)}
      </div>
    </div>
  );
}
