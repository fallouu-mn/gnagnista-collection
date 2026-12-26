import { fcfa, promoActive } from '@gnagnista/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Bouton, BoutonLien, toast } from '../../ui';
import { avecDates } from '../produits/calculs';
import { manquants } from '../apropos/champs';
import { Ligne } from '../composants/Ligne';
import { Page } from '../composants/Page';
import { montrerErreur, requetes } from '../donnees';
import { pluriel } from '../outils';
import { fermer } from './session';

/** L'onglet « Menu » : tout ce qui sert moins souvent. Son adresse reste /admin/plus. Les détails arrivent quand ils sont lus : rien ne bloque les liens. */
export function Plus() {
  const cache = useQueryClient();
  const aller = useNavigate();
  const [sortie, setSortie] = useState(false);
  const { data: produits } = useQuery(requetes.produits());
  const { data: categories } = useQuery(requetes.categories());
  const { data: avis } = useQuery(requetes.avis());
  const { data: videos } = useQuery(requetes.videos());
  const { data: reglages } = useQuery(requetes.reglages());
  const { data: ventes } = useQuery({ ...requetes.ventes('jour'), select: (v) => v.total });
  const { data: visites } = useQuery(requetes.statistiques(7));

  const promos = produits?.filter((p) => p.statut === 'EN_LIGNE' && promoActive(avecDates(p))).length;
  const vides = reglages && manquants(reglages.apropos).length;
  const affiches = avis?.filter((a) => a.publie).length;
  const enLigne = videos?.filter((v) => v.publiee).length;
  const aujourdhui = visites?.parJour.at(-1)?.visiteuses;

  const sortir = async () => {
    setSortie(true);
    try {
      await fermer(cache);
      await aller('/');
      toast({ texte: 'Vous êtes déconnectée' });
    } catch (e) {
      setSortie(false);
      montrerErreur(e);
    }
  };

  return (
    <Page titre="Menu">
      <Ligne vers="/admin/ventes" titre="Ventes" details={[ventes === undefined ? '' : ventes ? `${fcfa(ventes)} aujourd’hui` : 'Aucune vente aujourd’hui']} />
      <Ligne vers="/admin/promos" titre="Promos" details={[promos === undefined ? '' : promos ? `${pluriel(promos, 'article')} en promo` : 'Aucune promo en ce moment']} />
      <Ligne vers="/admin/videos" titre="Vidéos" details={[enLigne === undefined ? '' : enLigne ? `${pluriel(enLigne, 'vidéo')} en ligne` : 'Aucune vidéo en ligne']} />
      <Ligne vers="/admin/apropos" titre="À propos" details={[vides === undefined ? '' : vides ? `${pluriel(vides, 'information')} à compléter` : 'Page complète']} fin={!!vides && <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full bg-vif" />} />
      <Ligne vers="/admin/categories" titre="Catégories" details={[categories?.map((c) => c.nom).join(', ')]} />
      <Ligne vers="/admin/temoignages" titre="Témoignages" details={[affiches === undefined ? '' : affiches ? pluriel(affiches, 'avis affiché', 'avis affichés') : 'Aucun avis affiché']} />
      <Ligne vers="/admin/visites" titre="Visites et journal" details={[aujourdhui === undefined ? '' : `${pluriel(aujourdhui, 'visiteuse')} aujourd’hui`]} />
      <Ligne vers="/admin/reglages" titre="Réglages" details={['WhatsApp, Wave, Orange Money, accueil, alerte de stock']} />
      <div className="mt-8 grid gap-3 tablette:grid-cols-2">
        <BoutonLien to="/" variante="noir">Voir ma boutique</BoutonLien>
        <Bouton variante="contour" enCours={sortie} onClick={() => { void sortir(); }}>Se déconnecter</Bouton>
      </div>
    </Page>
  );
}
