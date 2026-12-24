import { useEffect, useRef, useState } from 'react';

const PAUSE = 250;

/** La frappe s'affiche tout de suite ; l'adresse et la liste suivent après une courte pause. */
export function Recherche({ valeur, chercher }: { valeur: string; chercher: (texte: string) => void }) {
  const [texte, setTexte] = useState(valeur);
  const [envoye, setEnvoye] = useState(valeur);
  const [vu, setVu] = useState(valeur);
  const minuterie = useRef<ReturnType<typeof setTimeout>>(undefined);
  // L'adresse a changé sans la frappe (bouton « Tout effacer », retour) : on suit.
  if (valeur !== vu) {
    setVu(valeur);
    if (valeur !== envoye) { setTexte(valeur); setEnvoye(valeur); }
  }
  useEffect(() => () => clearTimeout(minuterie.current), []);
  const envoyer = (t: string) => { clearTimeout(minuterie.current); setEnvoye(t.trim()); chercher(t.trim()); };
  const taper = (t: string) => {
    setTexte(t);
    clearTimeout(minuterie.current);
    minuterie.current = setTimeout(() => envoyer(t), PAUSE);
  };
  return (
    <form role="search" onSubmit={(e) => { e.preventDefault(); envoyer(texte); }} className="max-w-[420px] flex-[1_1_260px]">
      <input
        type="search" enterKeyHint="search" placeholder="Chercher une robe, une couleur…" aria-label="Chercher un article" maxLength={60}
        value={texte} onChange={(e) => taper(e.target.value)}
        className="min-h-[52px] w-full rounded-full border-[1.5px] border-noir bg-blanc px-[22px] placeholder:text-doux"
      />
    </form>
  );
}
