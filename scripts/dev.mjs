// npm run dev              : serveur (3000) et site (5173)
// npm run dev -- --exemple : site seul, avec les données d'exemple
import { spawn } from 'node:child_process';

const exemple = process.argv.includes('--exemple');
const espaces = exemple ? ['@gnagnista/web'] : ['@gnagnista/api', '@gnagnista/web'];
const env = exemple ? { ...process.env, VITE_MOCK: '1' } : process.env;

// Une seule ligne de commande : avec shell, Node déconseille de passer les arguments à part.
const enfants = espaces.map((espace) => spawn(`npm run dev -w ${espace}`, { stdio: 'inherit', shell: true, env }));

for (const enfant of enfants) {
  enfant.on('exit', (code) => {
    // Si l'un des deux s'arrête, l'autre n'a plus d'intérêt.
    for (const autre of enfants) if (autre !== enfant) autre.kill();
    process.exitCode ||= code ?? 0;
  });
}
