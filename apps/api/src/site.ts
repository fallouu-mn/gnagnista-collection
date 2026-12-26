import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import express, { Router } from 'express';
import { assetsCompresses } from './compression';
import type { Contexte } from './contexte';
import { introuvable } from './erreurs';
import { resumeErreur } from './journal';
import { reglagesPublics } from './services/reglages';
import { apercuProduit, apercuVideo, consignesRobots, echapper, habillerPage, planDuSite } from './services/partage';

/** Base muette : la page part quand même, avec l'affiche d'avant. */
const PATIENCE = 1500;

/** Ce que lisent WhatsApp et Google. */
export function referencement(ctx: Contexte): Router {
  const r = Router();
  r.get('/robots.txt', (_req, res) => { res.type('text/plain').send(consignesRobots(ctx.config)); });
  r.get('/sitemap.xml', async (_req, res) => { res.type('application/xml').set('Cache-Control', 'no-cache').send(await planDuSite(ctx)); });
  return r;
}

/** Le logo du rideau, sur l'accueil seulement. */
const LOGO = ['l-leaf', 'l-woman', 'l-crown', 'l-text'].map((c) => `</marque/${c}.webp>; rel=preload; as=image, `).join('');

/** Ce que la boutique montre en premier : les deux polices et les réglages. Annoncés avec la page, ils n'attendent pas la fin du JavaScript. */
function enAvance(dossier: string): string {
  const assets = join(dossier, 'assets');
  const polices = existsSync(assets) ? readdirSync(assets).filter((f) => /^(figtree-latin-wght|gloock-latin-400)-normal-.*\.woff2$/.test(f)) : [];
  return [
    ...polices.map((p) => `</assets/${p}>; rel=preload; as=font; type="font/woff2"; crossorigin`),
    '</api/settings>; rel=preload; as=fetch; crossorigin',
  ].join(', ');
}

type Fichiers = Record<string, { file: string; imports?: string[]; isEntry?: boolean }>;

/** Chaque page de la boutique est un fichier à part (apps/web/src/shop/cadre/pages.ts). Annoncé avec l'adresse demandée, il n'attend pas que le reste du site l'appelle. */
function codeDesPages(dossier: string): (chemin: string) => string {
  const liste = join(dossier, '.vite', 'manifest.json');
  const fichiers = existsSync(liste) ? JSON.parse(readFileSync(liste, 'utf8')) as Fichiers : {};
  const avec = (cle: string, vus: Set<string>): Set<string> => {
    const f = fichiers[cle];
    // Le fichier de départ est déjà dans la page.
    if (!f || f.isEntry || vus.has(f.file)) return vus;
    vus.add(f.file);
    f.imports?.forEach((i) => avec(i, vus));
    return vus;
  };
  const annonce = (page: string) => [...avec(`src/shop/${page}.tsx`, new Set())].map((f) => `</${f}>; rel=modulepreload, `).join('');
  const [accueil, catalogue, produit, apropos, conditions] = ['accueil/Accueil', 'catalogue/Catalogue', 'produit/Produit', 'apropos/APropos', 'conditions/Conditions'].map(annonce);
  const pages: Record<string, string | undefined> = { '/': accueil, '/boutique': catalogue, '/promos': catalogue, '/a-propos': apropos, '/conditions': conditions };
  return (chemin) => (chemin.startsWith('/produit/') ? produit : pages[chemin]) ?? '';
}

/** L'image principale passe devant tout le reste. Une adresse étrange reste hors de l'en-tête. */
const annonceImage = (adresse: string | undefined) => (adresse && /^[\w\-./:%,~@+=&?]+$/.test(adresse) ? `<${adresse}>; rel=preload; as=image; fetchpriority=high, ` : '');

/** Sert le site construit par Vite. Toute adresse sans extension renvoie index.html : React Router fait le reste. */
export function servirSite(dossier: string, contexte?: Contexte): Router {
  const site = Router();
  const avance = enAvance(dossier);
  const code = codeDesPages(dossier);
  // Les fichiers de /assets portent une empreinte dans leur nom : ils ne changent jamais.
  site.use('/assets', assetsCompresses(join(dossier, 'assets')), express.static(join(dossier, 'assets'), { immutable: true, maxAge: '1y', index: false }));
  // Le trafic de l'hébergeur est compté : ces fichiers lourds partent de Cloudinary. « ?secours » redemande celui du site.
  site.get(['/ambiance.mp3', '/videos/:fichier'], (req, res, suite) => {
    const adresse = contexte?.mediasDuSite.get(req.path);
    if (!adresse || 'secours' in req.query) return suite();
    res.set('Cache-Control', 'public, max-age=86400').redirect(adresse);
  });
  site.use(express.static(dossier, { maxAge: '1d', index: false }));

  if (contexte) {
    // Le site construit ne change pas tant que le serveur tourne.
    let page: Promise<string> | undefined;
    const lirePage = () => (page ??= readFile(join(dossier, 'index.html'), 'utf8'));

    // L'accueil part avec l'affiche de la première vidéo : elle se voit avant l'arrivée du JavaScript.
    // Gardée en mémoire, et relue dès que la vendeuse change quelque chose : la page n'attend pas la base, et ne montre jamais une ancienne affiche.
    let affiche = '';
    let avanceAccueil = code('/') + LOGO + avance;
    /** Le numéro de la boutique au moment de la lecture. 0 : pas encore lue. */
    let lue = 0;
    let enCours: Promise<unknown> | undefined;
    const relireAffiche = (): void => {
      const numero = contexte.version.lire();
      const lecture = reglagesPublics(contexte).then(({ accueil }) => {
        // Une lecture plus récente est déjà passée.
        if (numero < lue) return;
        lue = numero;
        const adresse = accueil.videos[0]?.affiche;
        affiche = adresse ? `<div class="brume affiche-avance"><img src="${echapper(adresse)}" alt="" fetchpriority="high" /></div>` : '';
        avanceAccueil = annonceImage(adresse) + code('/') + LOGO + avance;
      }).catch((erreur: unknown) => { contexte.journal.error(resumeErreur(erreur), 'affiche de l’accueil illisible'); }).finally(() => { if (enCours === lecture) enCours = undefined; });
      enCours = lecture;
    };
    contexte.version.ecouter(() => { if (lue) relireAffiche(); });
    site.get('/', async (_req, res) => {
      const premiere = lue === 0;
      if (contexte.version.lire() !== lue && !enCours) relireAffiche();
      // Au réveil du serveur, la page n'attend pas la base. Ensuite, la relecture est presque toujours déjà finie.
      if (!premiere && enCours) await Promise.race([enCours, new Promise((ok) => setTimeout(ok, PATIENCE))]);
      const html = await lirePage();
      res.set({ 'Cache-Control': 'no-cache', Link: avanceAccueil }).type('html').send(html.replace('<!--affiche-->', () => affiche));
    });

    site.get('/produit/:slug', async (req, res, suite) => {
      let apercu;
      try {
        apercu = await apercuProduit(contexte, req.params.slug);
      } catch (erreur) {
        // Sans la base, la page s'ouvre quand même : seul l'aperçu manque.
        contexte.journal.error(resumeErreur(erreur), 'aperçu de partage impossible');
        return suite();
      }
      // L'article n'est plus en vente : la page le dit à la cliente, et le code 404 le dit à Google.
      if (!apercu) return res.set({ 'Cache-Control': 'no-cache', Link: avance }).status(404).sendFile(join(dossier, 'index.html'));
      // La photo et l'article partent avec la page : sinon la photo attend le code du site, puis l'article.
      res.set({ 'Cache-Control': 'no-cache', Link: `${annonceImage(apercu.photo)}${code(req.path)}</api/products/${encodeURIComponent(req.params.slug)}>; rel=preload; as=fetch; crossorigin, ${avance}` });
      // Comme l'affiche de l'accueil : la photo se voit sans attendre le JavaScript.
      const photo = apercu.photo ? `<div class="photo-avance${apercu.seule ? ' justify-center' : ''}"><img src="${echapper(apercu.photo)}" alt="" fetchpriority="high" /></div>` : '';
      res.type('html').send(habillerPage((await lirePage()).replace('<!--affiche-->', () => photo), apercu));
    });
  }

  // Le lien partagé d'une vidéo. Le site l'ouvre par-dessus l'accueil.
  if (contexte) site.get('/video/:id', async (req, res, suite) => {
    let apercu;
    try {
      apercu = await apercuVideo(contexte, req.params.id);
    } catch (erreur) {
      contexte.journal.error(resumeErreur(erreur), 'aperçu de partage impossible');
      return suite();
    }
    const html = await readFile(join(dossier, 'index.html'), 'utf8');
    res.set({ 'Cache-Control': 'no-cache', Link: `${code('/')}</api/videos>; rel=preload; as=fetch; crossorigin, ${avance}` }).status(apercu ? 200 : 404).type('html').send(apercu ? habillerPage(html, apercu) : html);
  });

  site.get('/{*chemin}', (req, res) => {
    if (extname(req.path)) throw introuvable('Ce fichier n’existe pas.');
    // L'espace vendeuse n'a ni rideau ni réglages de la boutique.
    if (!/^\/admin(\/|$)/.test(req.path)) res.set('Link', code(req.path) + avance);
    res.set('Cache-Control', 'no-cache').sendFile(join(dossier, 'index.html'));
  });
  return site;
}
