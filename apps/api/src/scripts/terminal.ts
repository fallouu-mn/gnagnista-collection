import type { ReadStream, WriteStream } from 'node:tty';

export interface Terminal { entree: Pick<ReadStream, 'isTTY' | 'setRawMode' | 'on' | 'off' | 'resume' | 'pause' | 'setEncoding'>; sortie: Pick<WriteStream, 'write'> }

/** Pose une question. `cachee` : rien ne s'affiche pendant la frappe, pas même des étoiles. */
export function demander({ entree, sortie }: Terminal, question: string, { cachee = false } = {}): Promise<string> {
  if (!entree.isTTY) return Promise.reject(new Error('Lancez cette commande vous-même dans un terminal, par exemple PowerShell.'));
  sortie.write(question);
  entree.setRawMode(true);
  entree.setEncoding('utf8');
  entree.resume();
  return new Promise((ok, non) => {
    let saisie = '';
    const finir = (suite: () => void) => {
      entree.off('data', lire);
      entree.setRawMode(false);
      entree.pause();
      sortie.write('\n');
      suite();
    };
    const lire = (morceau: string | Buffer) => {
      const texte = String(morceau);
      if (texte.startsWith('\u001b')) return; // Flèches et autres touches spéciales.
      for (const c of texte) {
        if (c === '\r' || c === '\n') return finir(() => ok(saisie));
        if (c === '\u0003' || c === '\u0004') return finir(() => non(new Error('Annulé.')));
        if (c === '\u007f' || c === '\b') {
          if (saisie && !cachee) sortie.write('\b \b');
          saisie = [...saisie].slice(0, -1).join('');
        } else if (c >= ' ') {
          saisie += c;
          if (!cachee) sortie.write(c);
        }
      }
    };
    entree.on('data', lire);
  });
}
