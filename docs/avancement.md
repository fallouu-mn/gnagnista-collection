# Avancement

Chaque session met sa partie à jour à la fin de chaque étape : fait, reste, problème.

## Déjà prêt
- `packages/shared` : prix, promos, message WhatsApp, paiement, validation d'une commande (10 tests)
- `apps/api/prisma/schema.prisma` : schéma vérifié, migration à créer
- Contrat d'API, maquette, règles

## Socle
Terminé le 23 décembre 2026.

**Fait**
- Espaces npm, TypeScript 6.0.3, ESLint, tous les scripts de `CLAUDE.md`, plus `npm run build`, `npm start` et `npm run db:deploy` (migrations en production).
- Serveur : `/api/sante`, erreurs au format du contrat, `helmet`, journal sans donnée personnelle, site construit servi en production (8 tests).
- Base : première migration et `db:seed`, essayés sur un PostgreSQL 14 local et jetable. **Pas encore essayés sur Neon.**
- Données d'exemple : `packages/shared/src/exemples.ts`. Leurs promos finissent toujours 8 jours plus tard.
- Site : 6 routes avec des pages vides, admin chargé à part, composants de `src/ui`, client de données en deux versions (10 tests).
- Playwright : 34 tests, à 390 et 1280 px.

**Reste, avant la session B**
- `DATABASE_URL` est vide dans `.env` : coller l'adresse Neon, puis lancer `npm run db:migrate` et `npm run db:seed`.
- Le PC tourne sous Node 26. `docs/decisions.md` impose la branche 22 : tout passe sous Node 26, mais rien n'a été relancé sous Node 22.

**À savoir pour les sessions A, B et C**
- Les routes de la boutique sont dans `src/shop/routes.tsx`, l'entrée de l'admin dans `src/admin/index.tsx`, les routes de l'API dans `apps/api/src/routes.ts`. Personne n'a besoin de toucher à `src/routeur.tsx`.
- Données : `boutique` et `requetes` depuis `src/donnees`, `admin` depuis `src/donnees/admin` (dans `src/admin` seulement, ESLint le vérifie).
- Tous les composants se voient sur `/ui` avec `npm run dev:web`. Cette page n'existe pas en production.
- Connexion d'exemple : n'importe quel e-mail et mot de passe, sauf le mot de passe « faux », qui montre l'erreur. Les données factices sont gardées dans `localStorage`, clé `gc-exemple` : l'effacer remet tout à zéro.
- Un média dont l'identifiant commence par « / » est un fichier du site, pas une image Cloudinary. Le serveur doit renvoyer cette adresse telle quelle.
- `/api/sante` ne touche pas à la base, pour laisser Neon se mettre en veille.
- La base refuse un stock négatif et un avis publié sans texte ou sans accord (contraintes écrites à la main dans la migration).
- En production, `db:seed` ajoute seulement les catégories et les réglages.
- `npm run admin:create` affiche un message d'attente : la session B l'écrit à l'étape « Connexion ».

**À valider**
- Le contrat ne décrit pas les réponses de l'admin. Elles sont proposées dans `packages/shared/src/contrat.ts` et `schemas-admin.ts`, d'après le schéma Prisma. Les listes sont enveloppées comme dans la boutique : `{ produits }`, `{ commandes }`, `{ alertes }`…
- Pour une erreur `409`, `panier` (ou `nombre` pour une catégorie pleine) est placé à côté de `erreur`.
- Catégories de départ : la maquette dit Ensembles, Robes, Jupes ; le cahier des charges dit Robes, Jupes, T-shirts. Celles de la maquette sont en place, car 4 produits sur 5 sont des ensembles.
- Le motif « FF » se voit dans `v1.mp4` et aussi sur son affiche `p1.jpg`, première image du site.

## Session A, boutique
## Session B, serveur
## Session C, admin
## Assemblage

## En attente de Gnagna
- Lien Wave Business et compte marchand Orange Money (prévus sous deux jours)
- 15 produits avec photos, prix et stock
- Zones de livraison, échanges, horaires de réponse
- Accord des deux personnes filmées, et du photographe
- Trois vrais avis
- Nom de domaine
