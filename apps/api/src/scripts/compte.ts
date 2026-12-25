import { ConnexionSchema } from '@gnagnista/shared';
import type { Base, ouvrirBase } from '../base';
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

/** Neon propose aussi l'adresse entre guillemets, ou dans une commande « psql '…' ». */
const adresseDe = (saisie: string) => /postgres(?:ql)?:\/\/[^\s'"]+/.exec(saisie)?.[0];

/** Depuis le PC, sur la base du site en ligne. L'adresse est demandée ici, sans s'afficher : elle ne passe ni par .env, ni par la ligne de commande. */
export async function creerCompteDuSite(ouvrir: typeof ouvrirBase, terminal: Terminal): Promise<void> {
  const dire = (texte: string): void => { terminal.sortie.write(`${texte}\n`); };
  let adresse: string | undefined;
  while (!adresse) {
    adresse = adresseDe(await demander(terminal, 'Collez l’adresse de la base du site, puis Entrée (rien ne s’affiche) : ', { cachee: true }));
    if (!adresse) dire('Ce n’est pas une adresse de base. Elle commence par postgresql://.');
  }
  const base = ouvrir(adresse);
  try {
    const [table] = await base.$queryRaw<{ la: boolean }[]>`SELECT to_regclass('public.admin_users') IS NOT NULL AS la`;
    if (!table?.la) return dire('Cette base est vide. Attendez que le site ait démarré une première fois sur Render, puis recommencez.');
    // De quoi reconnaître la bonne base, sans montrer son adresse.
    const [produits, commandes, comptes] = await Promise.all([base.product.count(), base.order.count(), base.adminUser.count()]);
    dire(`Base trouvée. Produits : ${produits}, commandes : ${commandes}, comptes vendeuse : ${comptes}.`);
    if ((await demander(terminal, 'C’est bien la base du site ? Écrivez « oui » : ')).trim().toLowerCase() !== 'oui') return dire('Rien n’a changé.');
    await creerCompte(base, terminal);
  } finally {
    await base.$disconnect();
  }
}
