import { type CommandeAdmin, envoiIncertain, fcfa } from '@gnagnista/shared';
import { LogoPaiement } from '../../ui';
import { Etiquette, Ligne } from '../composants/Ligne';
import { quand } from '../outils';
import { aTraiter, lieu, NOM_STATUT, nomCliente } from './statuts';

export const EtiquetteStatut = ({ c }: { c: CommandeAdmin }) => <Etiquette ton={aTraiter(c) ? 'tendre' : c.statut === 'CONFIRMEE' ? 'noir' : 'gris'}>{NOM_STATUT[c.statut]}</Etiquette>;

const MoyenEtDate = ({ c }: { c: CommandeAdmin }) => <span className="flex items-center gap-1.5">{c.paiement && <LogoPaiement moyen={c.paiement} nomme className="size-5" />}{quand(c.creeLe)}</span>;

export const LigneCommande = ({ c }: { c: CommandeAdmin }) => (
  <Ligne vers={`/admin/commandes/${c.id}`} image={c.lignes[0]?.photo ?? null} titre={`${nomCliente(c)}, ${lieu(c)}`} details={[`${c.reference}, ${fcfa(c.total)}`, <MoyenEtDate key="date" c={c} />, envoiIncertain(c) && <b key="envoi" className="text-noir">Envoi non confirmé</b>]} fin={<EtiquetteStatut c={c} />} />
);
