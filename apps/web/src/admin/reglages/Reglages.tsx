import { type ModifReglages, numeroLocal, type ReglagesAdmin } from '@gnagnista/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { type ComponentProps, type FormEvent, useState } from 'react';
import { admin } from '../../donnees/admin';
import { ErreurAffichable } from '../../donnees/transport';
import { Bouton, Champ, cite, Panneau, toast } from '../../ui';
import { Attente } from '../composants/Attente';
import { ChampMotDePasse } from '../composants/ChampMotDePasse';
import { Etiquette, Ligne } from '../composants/Ligne';
import { Page, Sous } from '../composants/Page';
import { Quantite } from '../composants/Quantite';
import { useVoirErreur } from '../composants/useVoirErreur';
import { montrerErreur, requetes, useAction, useAnnulation } from '../donnees';
import { pluriel } from '../outils';
import { avantDe, type ErreursReglages, lireReglages, type SaisieReglages, saisieDe, versNumero } from './modele';

export function Reglages() {
  const reglages = useQuery(requetes.reglages());
  const [version, setVersion] = useState(0);
  return reglages.data
    ? <Formulaire key={version} r={reglages.data} remettre={() => setVersion((v) => v + 1)} />
    : <Page titre="Réglages" parent="/admin/plus"><Attente requete={reglages}>{() => null}</Attente></Page>;
}

type Envoi = Omit<ModifReglages, 'motDePasse'>;

function Formulaire({ r, remettre }: { r: ReglagesAdmin; remettre: () => void }) {
  const cache = useQueryClient();
  const annulation = useAnnulation();
  const [s, setS] = useState(() => saisieDe(r));
  const [erreurs, setErreurs] = useState<ErreursReglages>({});
  useVoirErreur(erreurs);
  /** Ce qui attend le mot de passe. */
  const [garde, setGarde] = useState<Envoi | null>(null);
  const [erreurMotDePasse, setErreurMotDePasse] = useState<string>();

  const envoyer = async (m: ModifReglages) => { cache.setQueryData(requetes.reglages().queryKey, await admin.modifierReglages(m)); };
  const { lancer, enCours } = useAction(({ modif, motDePasse }: { modif: Envoi; avant: Envoi; motDePasse?: string }) => envoyer({ ...modif, motDePasse }), {
    change: ['reglages', 'alertes'],
    succes: (_, { avant, motDePasse }) => {
      setGarde(null);
      toast({ texte: 'Réglages enregistrés', annuler: annulation(['reglages', 'alertes'], async () => { await envoyer({ ...avant, motDePasse }); remettre(); }) });
    },
    echec: (e) => {
      if (e instanceof ErreurAffichable && e.champs.motDePasse) return setErreurMotDePasse(e.champs.motDePasse);
      if (e instanceof ErreurAffichable && Object.keys(e.champs).length) { setGarde(null); setErreurs(e.champs); }
      montrerErreur(e);
    },
  });
  const enregistrer = () => {
    const lu = lireReglages(s, r);
    if ('erreurs' in lu) return setErreurs(lu.erreurs);
    if (Object.keys(lu.modif).length === 0) return toast({ texte: 'Rien n’a changé' });
    setErreurMotDePasse(undefined);
    if (lu.protege) setGarde(lu.modif);
    else lancer({ modif: lu.modif, avant: avantDe(lu.modif, r) });
  };
  const confirmer = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const motDePasse = String(new FormData(e.currentTarget).get('motDePasse') ?? '');
    if (motDePasse) lancer({ modif: garde!, avant: avantDe(garde!, r), motDePasse });
    else setErreurMotDePasse('Écrivez votre mot de passe.');
  };

  const champ = (cle: Exclude<keyof SaisieReglages, 'seuilStock'>, label: string, reste: Partial<ComponentProps<typeof Champ>>) => (
    <Champ label={label} forme="carre" autoComplete="off" value={s[cle]} erreur={erreurs[cle]} onChange={(e) => { setErreurs({}); setS((avant) => ({ ...avant, [cle]: e.target.value })); }} {...reste} />
  );
  const complet = (saisie: string) => { const n = versNumero(saisie); return n.length >= 10 ? `+${n.startsWith('221') ? `221 ${numeroLocal(n)}` : n}` : ''; };
  const numeros = 'Un numéro étranger s’écrit avec son indicatif.';
  return (
    <Page titre="Réglages" parent="/admin/plus" actions={<Bouton enCours={enCours} onClick={enregistrer}>Enregistrer</Bouton>}>
      <Ligne vers="/admin/reglages/accueil" titre="Vidéos, duos et textes de l’accueil" details={[`${pluriel(r.accueil.videos.length, 'vidéo')}, ${pluriel(r.accueil.aDeux.duos.length, 'duo')}, ${pluriel(r.accueil.phrases.length, 'phrase')}`]} />

      <Sous>Commandes</Sous>
      {champ('numeroWhatsapp', 'Numéro WhatsApp', { inputMode: 'tel', maxLength: 24, aide: `Vos clientes vous écrivent ici${complet(s.numeroWhatsapp) && ` : ${complet(s.numeroWhatsapp)}`}. ${numeros}` })}

      <Sous>Paiement</Sous>
      <div className="grid gap-5">
        {champ('numeroPaiement', 'Numéro Wave et Orange Money', { inputMode: 'tel', maxLength: 24, aide: `La cliente envoie l’argent à ce numéro${complet(s.numeroPaiement) && ` : ${complet(s.numeroPaiement)}`}.` })}
        {champ('beneficiaire', 'Nom du bénéficiaire', { maxLength: 60, aide: 'Écrivez-le comme dans vos comptes : la cliente le vérifie avant de payer.' })}
        <div>
          <div className="mb-2 flex items-center justify-between gap-3"><h3 className="font-texte text-base font-semibold">Wave</h3>{r.lienWave ? <Etiquette ton="noir">Lien actif</Etiquette> : <Etiquette ton="gris">Sans lien</Etiquette>}</div>
          {champ('lienWave', 'Lien Wave Business', { inputMode: 'url', autoCapitalize: 'none', spellCheck: false, maxLength: 300, placeholder: 'https://pay.wave.com/m/…', aide: 'Le site y ajoute le montant exact. Sans lien, la cliente copie votre numéro et le montant.' })}
          <aside aria-label="Où trouver ce lien ?" className="mt-3 rounded-champ bg-voile px-4 py-3.5 text-[15px]">
            <p className="font-semibold">Où trouver ce lien ?</p>
            <ol className="mt-1.5 grid list-decimal gap-1 pl-5">
              <li>Ouvrez l’app Wave Business, pas l’app Wave de tous les jours.</li>
              <li>Cherchez le lien de paiement, celui qui sert à encaisser à distance, puis copiez-le.</li>
              <li>Collez-le ici. Il commence par https://pay.wave.com/m/</li>
              <li>Faites un essai avec un petit montant avant de compter dessus.</li>
            </ol>
            <p className="mt-2">Vous ne le trouvez pas, ou il commence autrement ? Demandez au service client de Wave.</p>
          </aside>
        </div>
        <div>
          <div className="flex items-center justify-between gap-3"><h3 className="font-texte text-base font-semibold">Orange Money</h3>{r.orangeActif ? <Etiquette ton="noir">Actif</Etiquette> : <Etiquette ton="gris">En attente du compte marchand</Etiquette>}</div>
          <p className="mt-1.5 text-note text-doux">{r.orangeActif ? 'L’app s’ouvre avec le montant exact. Vous n’avez rien à régler ici.' : 'En attendant, la cliente copie votre numéro et le montant. Vous n’avez rien à régler ici.'}</p>
        </div>
      </div>

      <Sous>Stock</Sous>
      <div className="flex items-center justify-between gap-4">
        <p><span className="font-semibold">M’alerter quand il reste</span><span className="block text-note text-doux">{s.seuilStock >= 2 ? `Vos clientes voient aussi ${cite(`Plus que ${s.seuilStock}`)} à partir de là.` : `Vos clientes voient ${cite('Dernière pièce')} quand il en reste une.`}</span></p>
        <Quantite nom="seuil d’alerte" valeur={s.seuilStock} max={50} changer={(seuilStock) => setS((avant) => ({ ...avant, seuilStock }))} />
      </div>

      <Sous>Réseaux</Sous>
      <div className="grid gap-5">
        {champ('tiktok', 'Page TikTok', { inputMode: 'url', autoCapitalize: 'none', maxLength: 300, placeholder: 'https://www.tiktok.com/@…', aide: 'Vide : le lien disparaît du site.' })}
        {champ('snapchat', 'Page Snapchat', { inputMode: 'url', autoCapitalize: 'none', maxLength: 300, placeholder: 'https://www.snapchat.com/@…' })}
      </div>

      <Panneau ouvert={garde !== null} fermer={() => setGarde(null)} titre="C’est bien vous ?" forme="feuille">
        <form noValidate onSubmit={confirmer} className="grid gap-5">
          <p>Vous changez où vos clientes vous écrivent ou vous paient. Écrivez votre mot de passe pour continuer.</p>
          <ChampMotDePasse name="motDePasse" erreur={erreurMotDePasse} onChange={() => setErreurMotDePasse(undefined)} />
          <Bouton type="submit" large enCours={enCours}>Confirmer</Bouton>
        </form>
      </Panneau>
    </Page>
  );
}
