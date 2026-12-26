import { entree } from './entree';

/** Titre dont chaque ligne monte derrière un cache, la première fois qu'on la voit (shop.css, « Titre »). */
export function Titre({ niveau: Niveau = 'h2', lignes, className }: { niveau?: 'h1' | 'h2'; lignes: string[]; className?: string }) {
  return (
    <Niveau className={className ?? 'text-grand'}>
      {lignes.map((ligne, i) => (
        <span key={`${i}-${ligne}`} ref={entree} className="ligne block overflow-clip pb-[.12em]">
          {/* Safari récent prendrait ce texte qui monte comme repère, et ferait glisser la page avec lui. */}
          <span className="block [overflow-anchor:none]">{ligne}{i < lignes.length - 1 && ' '}</span>
        </span>
      ))}
    </Niveau>
  );
}
