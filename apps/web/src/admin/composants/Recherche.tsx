import { BoutonIcone } from '../../ui';

export function Recherche({ nom, valeur, changer }: { nom: string; valeur: string; changer: (valeur: string) => void }) {
  return (
    <div className="relative mb-1">
      <input type="search" enterKeyHint="search" aria-label={nom} placeholder={nom} value={valeur} onChange={(e) => changer(e.target.value)} className="min-h-[54px] w-full rounded-champ border-[1.5px] border-noir bg-blanc pr-14 pl-4 text-base placeholder:text-doux [&::-webkit-search-cancel-button]:hidden" />
      {valeur && <BoutonIcone icone="fermer" nom="Effacer la recherche" onClick={() => changer('')} className="absolute top-1 right-1" />}
    </div>
  );
}
