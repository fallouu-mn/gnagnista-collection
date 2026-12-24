import type { Apropos } from '@gnagnista/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { admin } from '../../donnees/admin';
import { ErreurAffichable } from '../../donnees/transport';
import { Bouton, BoutonLien, Champ, ChampTexte, toast } from '../../ui';
import { Attente } from '../composants/Attente';
import { Page } from '../composants/Page';
import { useVoirErreur } from '../composants/useVoirErreur';
import { montrerErreur, requetes, useAction, useAnnulation } from '../donnees';
import { ChoixPhoto } from '../medias/ChoixPhoto';
import { usePhoto } from '../medias/usePhoto';
import { CHAMPS, completion, lireApropos, resteAFaire } from './champs';

export function PageApropos() {
  const reglages = useQuery(requetes.reglages());
  // « Annuler » remplit de nouveau le formulaire avec les anciens textes.
  const [version, setVersion] = useState(0);
  return reglages.data
    ? <Formulaire key={version} depart={reglages.data.apropos} remettre={() => setVersion((v) => v + 1)} />
    : <Page titre="À propos" parent="/admin/plus"><Attente requete={reglages}>{() => null}</Attente></Page>;
}

function Formulaire({ depart, remettre }: { depart: Apropos; remettre: () => void }) {
  const cache = useQueryClient();
  const annulation = useAnnulation();
  const [textes, setTextes] = useState(depart);
  const [erreurs, setErreurs] = useState<Partial<Record<keyof Apropos, string>>>({});
  useVoirErreur(erreurs);
  const photo = usePhoto(depart.photo);
  const actuel: Apropos = { ...textes, photo: photo.valeur };
  const n = completion(actuel);

  const envoyer = async (apropos: Apropos) => {
    const r = await admin.modifierReglages({ apropos });
    cache.setQueryData(requetes.reglages().queryKey, r);
    return r;
  };
  const { lancer, enCours } = useAction(({ apropos }: { apropos: Apropos; avant: Apropos }) => envoyer(apropos), {
    change: ['reglages'],
    succes: (_, { avant }) => toast({ texte: 'Votre page À propos est à jour', annuler: annulation(['reglages'], async () => { await envoyer(avant); remettre(); }) }),
    echec: (e) => {
      if (e instanceof ErreurAffichable) setErreurs(Object.fromEntries(Object.entries(e.champs).map(([c, m]) => [c.replace(/^apropos\./, ''), m])));
      montrerErreur(e);
    },
  });
  const enregistrer = () => {
    const lu = lireApropos(actuel);
    if ('apropos' in lu) lancer({ apropos: lu.apropos, avant: depart });
    else setErreurs(lu.erreurs);
  };

  const enEnvoi = photo.envoi?.etat === 'envoi';
  return (
    <Page titre="À propos" parent="/admin/plus" actions={<><BoutonLien to="/a-propos" variante="contour">Voir la page</BoutonLien><Bouton enCours={enCours || enEnvoi} onClick={enregistrer}>{enEnvoi ? 'Envoi…' : 'Enregistrer'}</Bouton></>}>
      <p>Complété à {n} %</p>
      <div role="progressbar" aria-label="Page complétée" aria-valuemin={0} aria-valuemax={100} aria-valuenow={n} className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-voile">
        <span className="block h-full origin-left bg-ruban transition-transform duration-300 ease-doux" style={{ transform: `scaleX(${n / 100})` }} />
      </div>
      <p className="mt-2 text-note text-doux">{n === 100 ? 'Tout est rempli.' : `À compléter : ${resteAFaire(actuel)}. Une ligne vide reste cachée sur votre page.`}</p>
      <div className="mt-5 grid gap-5">
        <ChoixPhoto label="Votre photo" photo={photo} arche />
        {CHAMPS.map(({ cle, label, aide, exemple, max, genre }) => {
          const commun = {
            label, placeholder: exemple, maxLength: max, value: textes[cle], erreur: erreurs[cle],
            aide: cle === 'retrait' && textes.retrait.trim() && !textes.ville.trim() ? 'Écrivez aussi votre ville : sans elle, le retrait n’est pas proposé.' : aide,
            onChange: (e: { target: { value: string } }) => { setErreurs({}); setTextes((t) => ({ ...t, [cle]: e.target.value })); },
          };
          return genre === 'texte' ? <ChampTexte key={cle} {...commun} rows={8} /> : <Champ key={cle} {...commun} forme="carre" autoComplete="off" type={genre === 'mois' ? 'month' : 'text'} />;
        })}
      </div>
    </Page>
  );
}
