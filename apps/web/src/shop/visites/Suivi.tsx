import { choisirSuivi, useSuivi } from './visites';

/** Dans le pied de page : ce qui est compté, et le choix de refuser. */
export function Suivi() {
  const refuse = useSuivi((s) => s.refuse);
  return (
    <p role="status" className="col-span-full -mt-4 text-note text-doux">
      {refuse ? 'Vos visites ne sont pas comptées.' : 'La boutique compte les visites, sans votre nom ni votre position. Le détail s’efface après 30 jours.'}{' '}
      <ChoixSuivi />
    </p>
  );
}

export function ChoixSuivi() {
  const refuse = useSuivi((s) => s.refuse);
  return <button type="button" onClick={() => choisirSuivi(refuse)} className="min-h-touche font-semibold text-noir underline decoration-ruban decoration-3 underline-offset-5">{refuse ? 'Accepter le suivi' : 'Refuser le suivi'}</button>;
}
