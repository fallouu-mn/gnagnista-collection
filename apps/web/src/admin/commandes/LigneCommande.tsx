import { type CommandeAdmin, fcfa } from '@gnagnista/shared';
import { Etiquette, Ligne } from '../composants/Ligne';
import { quand } from '../outils';
import { aTraiter, lieu, NOM_STATUT } from './statuts';

export const EtiquetteStatut = ({ c }: { c: CommandeAdmin }) => <Etiquette ton={aTraiter(c) ? 'tendre' : c.statut === 'CONFIRMEE' ? 'noir' : 'gris'}>{NOM_STATUT[c.statut]}</Etiquette>;

export const LigneCommande = ({ c }: { c: CommandeAdmin }) => (
  <Ligne vers={`/admin/commandes/${c.id}`} image={c.lignes[0]?.photo ?? null} titre={`${c.prenom}, ${lieu(c)}`} details={[`${c.reference}, ${fcfa(c.total)}`, quand(c.creeLe)]} fin={<EtiquetteStatut c={c} />} />
);
