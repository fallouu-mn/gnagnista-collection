Lis `CLAUDE.md`, `docs/decisions.md`, `docs/contrat-api.md` et le plan du cahier des charges. Ouvre ensuite la maquette (`npx serve docs/maquette`) et regarde-la à 390 px et 1280 px avec Playwright.

Ta mission : poser le socle pour que trois sessions travaillent ensuite en parallèle sans se gêner. Ne construis aucun écran complet.

`packages/shared` et `apps/api/prisma/schema.prisma` existent déjà et sont vérifiés. Garde-les tels quels, sauf vraie erreur que tu m'expliques.

1. **Dépôt** : complète les espaces de travail npm, TypeScript, ESLint et tous les scripts listés dans `CLAUDE.md`. Respecte les versions imposées.
2. **Serveur** : Express avec `/api/sante`, gestion des erreurs au format du contrat, `helmet`, journal `pino` sans données personnelles. En production, il sert aussi le site construit.
3. **Base** : configuration Prisma 7 avec l'adaptateur PostgreSQL, première migration, puis `db:seed` avec les 5 produits de la maquette, les 3 catégories, les réglages et le texte À propos. Un avis sans texte ne se publie pas.
4. **Données d'exemple** : `packages/shared/src/exemples.ts`, avec les mêmes 5 produits, au format du contrat. Le site doit tourner avec `VITE_MOCK=1`, sans serveur.
5. **Site** : Vite, routes de `/`, `/boutique`, `/promos`, `/produit/:slug`, `/a-propos`, `/admin/*` avec des pages vides. L'admin est chargé à part.
6. **Design** : couleurs, polices et espacements dans le `@theme` de Tailwind. Copie les images et vidéos utiles de la maquette dans `apps/web/public`.
7. **Composants communs** dans `src/ui` : bouton, champ avec erreur, panneau (tiroir et feuille du bas), toast, puce de filtre, compteur − et +. Ils gèrent le clavier et la réduction des animations.
8. **Accès aux données** : un seul client typé, avec deux versions (serveur et exemple) derrière la même interface.

Si `DATABASE_URL` est vide dans `.env`, prépare tout, dis-le-moi et passe à la suite.

C'est fini quand `npm run check`, `npm run build` et un test Playwright qui ouvre les 6 pages passent. Mets `docs/avancement.md` à jour, puis fais un commit par étape.

Commence par me donner ton plan en 10 lignes, puis avance sans attendre.
