import { Router } from 'express';
import {
  ConnexionSchema, EnvoiVideoSchema, LectureAlertesSchema, ModifAvisSchema, ModifCategorieSchema, ModifProduitSchema, ModifReglagesSchema, ModifVideoSchema, NouveauProduitSchema, NouvelAvisSchema, NouvelleCategorieSchema,
  OrdreSchema, PERIODES_VENTES, PromoSchema, STATUTS,
} from '@gnagnista/shared';
import { z } from 'zod';
import type { Contexte } from '../contexte';
import { cleAdresse } from '../limites';
import { lireAlertes, listerAlertes } from '../services/alertes';
import { creerAvis, listerAvis, modifierAvis, supprimerAvis } from '../services/avis';
import { creerCategorie, listerCategories, modifierCategorie, ordonnerCategories, supprimerCategorie } from '../services/categories';
import { signerEnvoi } from '../services/cloudinary';
import { changerStatut, effacerCliente, lireCommande, listerCommandes } from '../services/commandes-admin';
import { fermerSession, ouvrirSession } from '../services/connexion';
import {
  creerProduit, dupliquerProduit, lireProduitAdmin, listerProduits, mettreEnPromo, modifierProduit, restaurerProduit, supprimerProduit,
} from '../services/produits';
import { modifierReglages, reglagesAdmin } from '../services/reglages';
import { annulerVente, lireVentes, noterVente } from '../services/ventes';
import { listerVideos, modifierVideo, preparerEnvoi, recevoirVideo, restaurerVideo, supprimerVideo } from '../services/videos';
import { lireStatistiques, lireVisiteuse, listerVisiteuses } from '../services/visites';
import { effacerCookie, exigerOrigine, exigerSession, poserCookie, vendeuse } from '../session';

// Ces petites demandes n'ont pas de schéma dans packages/shared.
const RestaurerSchema = z.object({ statut: z.enum(['BROUILLON', 'EN_LIGNE', 'MASQUE']).default('MASQUE') });
const StatutSchema = z.object({ statut: z.enum(STATUTS) });
const RechercheSchema = z.object({ statut: z.enum(STATUTS).optional().catch(undefined), q: z.string().trim().max(100).optional().catch(undefined) });
const PeriodeSchema = z.object({ jours: z.enum(['1', '7', '30']).catch('7').transform((j) => Number(j) as 1 | 7 | 30) });
const VentesSchema = z.object({ periode: z.enum(PERIODES_VENTES).catch('jour') });
const VisiteusesSchema = z.object({
  jour: z.iso.date().optional().catch(undefined), provenance: z.string().trim().max(40).optional().catch(undefined),
  panierSansCommande: z.string().optional().catch(undefined).transform((v) => v === '1'),
});
const VersSchema = z.object({ vers: z.string().min(1).optional() });

export function routesAdmin(ctx: Contexte): Router {
  const r = Router();
  r.use((_req, res, suite) => { res.set('Cache-Control', 'no-store'); suite(); });

  r.post('/login', exigerOrigine(ctx.config), async (req, res) => {
    const { email, jeton } = await ouvrirSession(ctx, ConnexionSchema.parse(req.body), cleAdresse(req));
    poserCookie(res, ctx.config, jeton);
    res.json({ email });
  });

  // Tout ce qui suit exige la session, même une adresse qui n'existe pas.
  r.use(exigerSession(ctx), exigerOrigine(ctx.config));

  r.post('/logout', async (_req, res) => {
    await fermerSession(ctx, vendeuse(res));
    effacerCookie(res, ctx.config);
    res.status(204).end();
  });
  r.get('/moi', (_req, res) => { res.json({ email: vendeuse(res).email }); });

  r.get('/products', async (_req, res) => { res.json({ produits: await listerProduits(ctx) }); });
  r.post('/products', async (req, res) => { res.status(201).json(await creerProduit(ctx, NouveauProduitSchema.parse(req.body))); });
  r.get('/products/:id', async (req, res) => { res.json(await lireProduitAdmin(ctx, req.params.id)); });
  r.patch('/products/:id', async (req, res) => { res.json(await modifierProduit(ctx, req.params.id, ModifProduitSchema.parse(req.body))); });
  r.delete('/products/:id', async (req, res) => { await supprimerProduit(ctx, req.params.id); res.status(204).end(); });
  r.post('/products/:id/restaurer', async (req, res) => { res.json(await restaurerProduit(ctx, req.params.id, RestaurerSchema.parse(req.body ?? {}).statut)); });
  r.post('/products/:id/dupliquer', async (req, res) => { res.status(201).json(await dupliquerProduit(ctx, req.params.id)); });
  r.post('/variants/:id/vendu', async (req, res) => { res.status(201).json(await noterVente(ctx, req.params.id)); });
  r.get('/ventes', async (req, res) => { res.json(await lireVentes(ctx, VentesSchema.parse(req.query).periode)); });
  r.delete('/ventes/:id', async (req, res) => { await annulerVente(ctx, req.params.id); res.status(204).end(); });
  r.post('/promos', async (req, res) => { res.json({ produits: await mettreEnPromo(ctx, PromoSchema.parse(req.body)) }); });

  r.get('/categories', async (_req, res) => { res.json({ categories: await listerCategories(ctx) }); });
  r.post('/categories', async (req, res) => { res.status(201).json(await creerCategorie(ctx, NouvelleCategorieSchema.parse(req.body).nom)); });
  r.post('/categories/ordre', async (req, res) => { await ordonnerCategories(ctx, OrdreSchema.parse(req.body).ids); res.status(204).end(); });
  r.patch('/categories/:id', async (req, res) => { res.json(await modifierCategorie(ctx, req.params.id, ModifCategorieSchema.parse(req.body))); });
  r.delete('/categories/:id', async (req, res) => { await supprimerCategorie(ctx, req.params.id, VersSchema.parse(req.query).vers); res.status(204).end(); });

  r.get('/orders', async (req, res) => { res.json({ commandes: await listerCommandes(ctx, RechercheSchema.parse(req.query)) }); });
  r.get('/orders/:id', async (req, res) => { res.json(await lireCommande(ctx, req.params.id)); });
  r.post('/orders/:id/statut', async (req, res) => { res.json(await changerStatut(ctx, req.params.id, StatutSchema.parse(req.body).statut)); });
  r.post('/orders/:id/effacer-cliente', async (req, res) => { res.json(await effacerCliente(ctx, req.params.id)); });

  r.get('/settings', async (_req, res) => { res.json(await reglagesAdmin(ctx)); });
  r.patch('/settings', async (req, res) => { res.json(await modifierReglages(ctx, vendeuse(res), ModifReglagesSchema.parse(req.body))); });
  r.get('/testimonials', async (_req, res) => { res.json({ avis: await listerAvis(ctx) }); });
  r.post('/testimonials', async (req, res) => { res.status(201).json(await creerAvis(ctx, NouvelAvisSchema.parse(req.body))); });
  r.patch('/testimonials/:id', async (req, res) => { res.json(await modifierAvis(ctx, req.params.id, ModifAvisSchema.parse(req.body))); });
  r.delete('/testimonials/:id', async (req, res) => { await supprimerAvis(ctx, req.params.id); res.status(204).end(); });
  r.get('/videos', async (_req, res) => { res.json({ videos: await listerVideos(ctx) }); });
  r.post('/videos/envoi', async (req, res) => { res.status(201).json(await preparerEnvoi(ctx, EnvoiVideoSchema.parse(req.body ?? {}).id)); });
  r.post('/videos/:id/recue', async (req, res) => { res.json(await recevoirVideo(ctx, req.params.id)); });
  r.patch('/videos/:id', async (req, res) => { res.json(await modifierVideo(ctx, req.params.id, ModifVideoSchema.parse(req.body))); });
  r.delete('/videos/:id', async (req, res) => { await supprimerVideo(ctx, req.params.id); res.status(204).end(); });
  r.post('/videos/:id/restaurer', async (req, res) => { res.json(await restaurerVideo(ctx, req.params.id)); });
  r.post('/uploads/sign', (_req, res) => { res.json(signerEnvoi(ctx)); });

  r.get('/notifications', async (_req, res) => { res.json({ alertes: await listerAlertes(ctx) }); });
  r.post('/notifications/read', async (req, res) => { await lireAlertes(ctx, LectureAlertesSchema.parse(req.body)); res.status(204).end(); });
  r.get('/stats', async (req, res) => { res.json(await lireStatistiques(ctx, PeriodeSchema.parse(req.query).jours)); });
  r.get('/visitors', async (req, res) => { res.json({ visiteuses: await listerVisiteuses(ctx, VisiteusesSchema.parse(req.query)) }); });
  r.get('/visitors/:id', async (req, res) => { res.json(await lireVisiteuse(ctx, req.params.id)); });
  return r;
}
