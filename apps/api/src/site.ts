import { extname, join } from 'node:path';
import express, { Router } from 'express';
import { introuvable } from './erreurs';

/** Sert le site construit par Vite. Toute adresse sans extension renvoie index.html : React Router fait le reste. */
export function servirSite(dossier: string): Router {
  const site = Router();
  // Les fichiers de /assets portent une empreinte dans leur nom : ils ne changent jamais.
  site.use('/assets', express.static(join(dossier, 'assets'), { immutable: true, maxAge: '1y', index: false }));
  site.use(express.static(dossier, { maxAge: '1d', index: false }));
  site.get('/{*chemin}', (req, res) => {
    if (extname(req.path)) throw introuvable('Ce fichier n’existe pas.');
    res.set('Cache-Control', 'no-cache').sendFile(join(dossier, 'index.html'));
  });
  return site;
}
