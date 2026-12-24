import { readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';
import type { RequestHandler } from 'express';

const TYPES: Record<string, string> = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const enBrotli = (texte: Buffer) => promisify(brotliCompress)(texte, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } });

/**
 * Le code du site, environ quatre fois plus léger sur le réseau. Chaque fichier est compressé une fois, au démarrage, et gardé en mémoire :
 * son nom porte une empreinte, il ne change donc jamais. Seuls les fichiers présents au démarrage sont servis ainsi.
 */
export function assetsCompresses(dossier: string): RequestHandler {
  let noms: string[] = [];
  try {
    noms = readdirSync(dossier).filter((n) => TYPES[extname(n)]);
  } catch {
    // Pas encore construit : express.static répondra 404.
  }
  const prets = new Map<string, Record<'br' | 'gzip', Promise<Buffer | null>>>(noms.map((nom) => {
    const texte = readFile(join(dossier, nom));
    // En cas d'échec, le fichier part simplement sans compression.
    const compresse = (faire: (t: Buffer) => Promise<Buffer>) => texte.then(faire).catch(() => null);
    return [`/${nom}`, { br: compresse(enBrotli), gzip: compresse((t) => promisify(gzip)(t)) }];
  }));
  return async (req, res, suite) => {
    const versions = req.method === 'GET' || req.method === 'HEAD' ? prets.get(req.path) : undefined;
    if (!versions) return suite();
    res.vary('Accept-Encoding');
    // Les navigateurs citent gzip d'abord, sans le préférer : brotli est plus léger.
    const codage = (['br', 'gzip'] as const).find((c) => req.acceptsEncodings(c));
    const corps = codage && await versions[codage];
    if (!corps) return suite();
    res.set({ 'Content-Type': TYPES[extname(req.path)]!, 'Content-Encoding': codage, 'Cache-Control': 'public, max-age=31536000, immutable' }).send(corps);
  };
}
