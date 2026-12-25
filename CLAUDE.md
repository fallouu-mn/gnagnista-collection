# Gnagnista Collection

Boutique de vêtements en ligne pour Gnagna Diouf (Thiaroye, Sénégal). La cliente remplit son panier, puis paie par Wave ou Orange Money, ou commande sur WhatsApp. La vendeuse gère tout depuis `/admin`, sur son téléphone.

## Où trouver quoi

- `docs/cahier-des-charges.md` : les règles du produit. **En cas de doute sur un comportement, c'est lui qui décide.**
- `docs/maquette/` : la référence visuelle, un site HTML qui fonctionne (`npx serve docs/maquette`). **En cas de doute sur l'apparence ou un mouvement, c'est elle qui décide.** Lis son code avant de refaire un écran.
- `docs/contrat-api.md` : la forme exacte des requêtes et réponses.
- `docs/decisions.md` : versions imposées et choix déjà pris. À lire avant d'installer un paquet.
- `docs/avancement.md` : ce qui est fait. Mets ta section à jour à la fin de chaque étape.
- `prompts/` : les consignes de chaque session.

## Stack

React, TypeScript, Vite, Tailwind, React Router, Motion, TanStack Query, Zustand. Express, Prisma, PostgreSQL. Cloudinary pour les photos et vidéos. Un seul service Node sert l'API et le site.

```
apps/web/src/shop     la boutique            (session A)
apps/api              le serveur et la base  (session B)
apps/web/src/admin    l'espace vendeuse      (session C)
apps/web/src/ui       composants communs     (socle)
packages/shared       prix, message WhatsApp, paiement, schémas Zod, données d'exemple
```

## Commandes

- `npm run dev` : site et serveur
- `npm run dev:web` : site seul, avec les données d'exemple (`VITE_MOCK=1`)
- `npm run check` : types, lint et tests. **Doit passer avant chaque commit.**
- `npm run e2e` : parcours Playwright
- `npm run recette` : la recette du cahier des charges, avec le vrai serveur et une base neuve
- `npm run db:migrate`, `npm run db:seed`, `npm run admin:create` (base de `.env`), `npm run admin:site` (base du site en ligne)

## Règles qui ne se discutent pas

1. **Argent** : les prix sont des entiers en FCFA. Le serveur recalcule tout. Un prix reçu du navigateur est ignoré.
2. **Un seul endroit** : prix, promos, message WhatsApp et liens de paiement viennent de `packages/shared`. Ne les réécris jamais ailleurs.
3. **Stock** : il change dans une transaction, avec une condition `stock >= quantité`. Il ne devient jamais négatif.
4. **Paiement** : le site ne confirme jamais un paiement. Seule la vendeuse touche « Argent reçu ». Voir `.claude/rules/paiement.md`.
5. **Rien d'inventé** : pas de faux avis, de faux compteur, de fausse rareté ni de fausse note. Une information absente reste cachée.
6. **Secrets** : dans `.env`, jamais dans le code, les logs ou un commit.
7. **Vie privée** : ni adresse IP, ni position. Le journal des visites s'efface après 30 jours.

## Style

- Le téléphone d'abord : conçois à 390 px, puis vérifie 820 px et 1280 px.
- Tous les textes sont en français simple. La boutique vouvoie la cliente.
- Le code est en français pour le métier (`prixActif`, `commande`) et en anglais pour la technique (`useQuery`, `router`).
- Zones à toucher : 44 px minimum ; bouton principal : 52 px minimum.
- Chaque écran a un état de chargement, un état vide et un état d'erreur.
- Le code de `src/admin` est chargé à part : une cliente ne le télécharge jamais.

## Façon de travailler

- Avance par petites étapes : une étape, ses tests, un commit en français (`boutique : fiche produit avec tailles`).
- Après chaque écran, prends une capture à 390 px avec Playwright et compare-la à la maquette.
- Reste dans les dossiers de ta session. Pour changer `packages/shared`, le schéma Prisma ou le contrat, arrête-toi et demande : c'est un commit séparé, fusionné avant de continuer.
- N'ajoute pas de bibliothèque sans demander.
- Si une information manque, écris-la dans `docs/avancement.md` et continue avec une donnée d'exemple clairement marquée.
- Ne dis jamais qu'une chose marche sans l'avoir lancée.
