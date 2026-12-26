import { type VideoAdmin, VIDEOS_ACCUEIL, VIDEOS_EN_LIGNE_MAX } from '@gnagnista/shared';
import { useQuery } from '@tanstack/react-query';
import { BoutonLien } from '../../ui';
import { Attente, Vide } from '../composants/Attente';
import { Etiquette, Ligne, Liste } from '../composants/Ligne';
import { Page } from '../composants/Page';
import { requetes } from '../donnees';
import { pluriel } from '../outils';
import { nomVideo } from './modele';

const etiquette = (v: VideoAdmin) => (!v.prete ? <Etiquette>Se prépare</Etiquette> : v.publiee ? <Etiquette ton="noir">En ligne</Etiquette> : <Etiquette ton="gris">Masquée</Etiquette>);

export function ListeVideos() {
  const videos = useQuery(requetes.videos());
  const { data: produits = [] } = useQuery(requetes.produits());
  const enLigne = videos.data?.filter((v) => v.publiee).length ?? 0;
  return (
    <Page titre="Vidéos" parent="/admin/plus" actions={<BoutonLien to="/admin/videos/nouvelle">Ajouter une vidéo</BoutonLien>}>
      <p>Vos nouveautés, filmées. L’accueil montre les {VIDEOS_ACCUEIL} plus récentes.</p>
      {enLigne > VIDEOS_ACCUEIL && <p className="mt-2 text-note text-doux">{enLigne} en ligne, sur {VIDEOS_EN_LIGNE_MAX} au plus. Les plus anciennes se voient en glissant d’une vidéo à l’autre.</p>}
      <Attente requete={videos}>
        {(liste) => liste.length === 0 ? <Vide>Aucune vidéo pour le moment. Filmez une tenue, puis ajoutez la vidéo ici : la section apparaîtra sur l’accueil.</Vide> : (
          <Liste>{liste.map((v) => (
            <Ligne key={v.id} vers={`/admin/videos/${v.id}`} image={v.prete ? v.affiche : null} titre={nomVideo(v, produits)} fin={etiquette(v)}
              details={[v.titre && v.articles.length ? nomVideo({ ...v, titre: '' }, produits) : '', `${pluriel(Math.round(v.duree), 'seconde')}, ${v.vues ? `${pluriel(v.vues, 'vue')} en 30 jours` : 'pas encore vue'}`]} />
          ))}</Liste>
        )}
      </Attente>
    </Page>
  );
}
