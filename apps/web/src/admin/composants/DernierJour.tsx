import { finsRapides, jourDakar } from '@gnagnista/shared';
import { Champ, GroupePuces, Puce } from '../../ui';

/** Le dernier jour d'une promo, obligatoire : un toucher suffit, ou n'importe quelle autre date. */
export function DernierJour({ valeur, changer, erreur }: { valeur: string; changer: (jour: string) => void; erreur?: string }) {
  return (
    <div className="grid gap-3">
      <Champ label="Dernier jour de la promo" forme="carre" type="date" required min={jourDakar()} aide="La promo s’arrête ce jour-là à minuit. L’ancien prix revient tout seul." value={valeur} onChange={(e) => changer(e.target.value)} erreur={erreur} />
      <GroupePuces nom="Durée de la promo">
        {finsRapides().map(({ nom, jour }) => <Puce key={nom} active={valeur === jour} onClick={() => changer(jour)}>{nom}</Puce>)}
      </GroupePuces>
    </div>
  );
}
