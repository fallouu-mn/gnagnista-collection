import { ConnexionSchema } from '@gnagnista/shared';
import { useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useRef, useState } from 'react';
import { Link } from 'react-router';
import { admin } from '../../donnees/admin';
import { ErreurAffichable } from '../../donnees/transport';
import { Bouton, Champ, Icone } from '../../ui';
import { ChampMotDePasse } from '../composants/ChampMotDePasse';
import { messageErreur } from '../donnees';
import { ouvrir } from './session';

export function Connexion() {
  const cache = useQueryClient();
  const formulaire = useRef<HTMLFormElement>(null);
  const [email, setEmail] = useState('');
  const [motDePasse, setMotDePasse] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [erreurs, setErreurs] = useState<Record<string, string>>({});

  const signaler = (e: Record<string, string>) => {
    setErreurs(e);
    const premier = ['email', 'motDePasse'].find((c) => e[c]);
    if (premier) formulaire.current?.querySelector<HTMLInputElement>(`[name=${premier}]`)?.focus();
  };

  const envoyer = async (e: FormEvent) => {
    e.preventDefault();
    const lu = ConnexionSchema.safeParse({ email: email.trim(), motDePasse });
    if (!lu.success) return signaler(Object.fromEntries(lu.error.issues.map((i) => [i.path.join('.'), i.message])));
    signaler({});
    setEnCours(true);
    try {
      ouvrir(cache, await admin.connexion(lu.data));
    } catch (erreur) {
      setEnCours(false);
      const champs = erreur instanceof ErreurAffichable ? erreur.champs : {};
      signaler(Object.keys(champs).length ? champs : { formulaire: messageErreur(erreur) });
    }
  };

  return (
    <div className="min-h-svh bg-blanc">
      <title>Espace vendeuse | Gnagnista Collection</title>
      <div className="mx-auto flex h-16 max-w-[720px] items-center justify-end pr-2.5 tablette:max-w-[900px]">
        <Link to="/" aria-label="Quitter et voir la boutique" className="grid size-[46px] place-items-center rounded-full hover:bg-voile"><Icone nom="fermer" /></Link>
      </div>
      <main className="mx-auto max-w-[440px] px-[18px] pb-16 text-center">
        <img src="/marque/logo.webp" alt="Gnagnista Collection" width={944} height={760} className="mx-auto h-auto w-[170px]" />
        <h1 className="mt-[18px] mb-1.5 text-[34px]">Espace vendeuse</h1>
        <p>Connectez-vous pour gérer vos produits et vos commandes.</p>
        <form ref={formulaire} noValidate onSubmit={(e) => { void envoyer(e); }} className="mt-6 grid gap-4 text-left">
          <Champ label="E-mail" forme="carre" name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} erreur={erreurs.email} />
          <ChampMotDePasse name="motDePasse" value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} erreur={erreurs.motDePasse} />
          <p role="alert" className="font-medium text-erreur empty:hidden">{erreurs.formulaire}</p>
          <Bouton type="submit" large enCours={enCours} className="mt-1">Se connecter</Bouton>
        </form>
        <p className="mt-7 border-t border-noir/11 pt-5">
          Vous êtes cliente ? Vous n’avez pas besoin de compte.{' '}
          <Link to="/boutique" className="inline-block py-2.5 font-semibold underline decoration-ruban decoration-3 underline-offset-6">Voir la boutique</Link>
        </p>
      </main>
    </div>
  );
}
