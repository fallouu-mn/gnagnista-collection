import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import express, { Router } from 'express';
import { assetsCompresses } from './compression';
import type { Contexte } from './contexte';
import { introuvable } from './erreurs';
import { resumeErreur } from './journal';
import { apercuProduit, consignesRobots, habillerPage, planDuSite } from './services/partage';

/** Ce que lisent WhatsApp et Google. */
export function referencement(ctx: Contexte): Router {
  const r = Router();
  r.get('/robots.txt', (_req, res) => { res.type('text/plain').send(consignesRobots(ctx.config.siteUrl)); });
  r.get('/sitemap.xml', async (_req, res) => { res.type('application/xml').set('Cache-Control', 'public, max-age=3600').send(await planDuSite(ctx)); });
  return r;
}

/** Sert le site construit par Vite. Toute adresse sans extension renvoie index.html : React Router fait le reste. */
export function servirSite(dossier: string, contexte?: Contexte): Router {
  const site = Router();
  // Les fichiers de /assets portent une empreinte dans leur nom : ils ne changent jamais.
  site.use('/assets', assetsCompresses(join(dossier, 'assets')), express.static(join(dossier, 'assets'), { immutable: true, maxAge: '1y', index: false }));
  site.use(express.static(dossier, { maxAge: '1d', index: false }));

  if (contexte) {
    // Le site construit ne change pas tant que le serveur tourne.
    let page: Promise<string> | undefined;
    site.get('/produit/:slug', async (req, res, suite) => {
      let apercu;
      try {
        apercu = await apercuProduit(contexte, req.params.slug);
      } catch (erreur) {
        // Sans la base, la page s'ouvre quand même : seul l'aperçu manque.
        contexte.journal.error(resumeErreur(erreur), 'aperçu de partage impossible');
        return suite();
      }
      res.set('Cache-Control', 'no-cache');
      // L'article n'est plus en vente : la page le dit à la cliente, et le code 404 le dit à Google.
      if (!apercu) return res.status(404).sendFile(join(dossier, 'index.html'));
      res.type('html').send(habillerPage(await (page ??= readFile(join(dossier, 'index.html'), 'utf8')), apercu));
    });
  }

  site.get('/{*chemin}', (req, res) => {
    if (extname(req.path)) throw introuvable('Ce fichier n’existe pas.');
    res.set('Cache-Control', 'no-cache').sendFile(join(dossier, 'index.html'));
  });
  return site;
}
