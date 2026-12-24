import { ConnexionSchema } from '@gnagnista/shared';
import type { Base } from '../base';
import { compteExiste, enregistrerCompte, MOT_DE_PASSE_MIN } from '../services/connexion';
import { demander, type Terminal } from './terminal';

/** Demande l'e-mail et le mot de passe. Rien n'est affiché ni gardé en clair. */
export async function creerCompte(base: Base, terminal: Terminal): Promise<void> {
  const dire = (texte: string): void => { terminal.sortie.write(`${texte}\n`); };
  let email: string;
  for (;;) {
    email = (await demander(terminal, 'E-mail de la vendeuse : ')).trim();
    if (ConnexionSchema.shape.email.safeParse(email).success) break;
    dire('Cette adresse ne semble pas correcte.');
  }
  const existe = await compteExiste(base, email);
  if (existe) {
    dire('Ce compte existe déjà. Son mot de passe sera remplacé, et ses appareils seront déconnectés.');
    if ((await demander(terminal, 'Écrivez «\u00a0oui\u00a0» pour continuer : ')).trim().toLowerCase() !== 'oui') return dire('Rien n’a changé.');
  }
  for (;;) {
    const motDePasse = await demander(terminal, `Mot de passe, ${MOT_DE_PASSE_MIN} caractères au moins (rien ne s’affiche) : `, { cachee: true });
    if (motDePasse.length < MOT_DE_PASSE_MIN || motDePasse.length > 200) dire(`Il faut entre ${MOT_DE_PASSE_MIN} et 200 caractères.`);
    else if (await demander(terminal, 'Encore une fois : ', { cachee: true }) !== motDePasse) dire('Les deux mots de passe sont différents.');
    else {
      await enregistrerCompte(base, email, motDePasse);
      return dire(existe ? 'Mot de passe changé.' : 'Compte créé. La connexion se fait sur /admin.');
    }
  }
}
