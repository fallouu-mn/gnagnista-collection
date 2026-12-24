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
- Base : première migration et `db:seed` en place sur Neon depuis le 24 décembre 2026 (3 catégories, 5 produits d'exemple, aucun avis publié).
- Données d'exemple : `packages/shared/src/exemples.ts`. Leurs promos finissent toujours 8 jours plus tard.
- Site : 6 routes avec des pages vides, admin chargé à part, composants de `src/ui`, client de données en deux versions (10 tests).
- Playwright : 34 tests, à 390 et 1280 px.

**Reste, avant la mise en ligne**
- Relancer `npm run check`, `npm run build` et `npm run e2e` sous Node 22 : tout n'a été essayé que sous Node 26.

**À savoir pour les sessions A, B et C**
- Les routes de la boutique sont dans `src/shop/routes.tsx`, l'entrée de l'admin dans `src/admin/index.tsx`, les routes de l'API dans `apps/api/src/routes.ts`. Personne n'a besoin de toucher à `src/routeur.tsx`.
- Données : `boutique` et `requetes` depuis `src/donnees`, `admin` depuis `src/donnees/admin` (dans `src/admin` seulement, ESLint le vérifie).
- Tous les composants se voient sur `/ui` avec `npm run dev:web`. Cette page n'existe pas en production.
- Connexion d'exemple : n'importe quel e-mail et mot de passe, sauf le mot de passe « faux », qui montre l'erreur. Les données factices sont gardées dans `localStorage`, clé `gc-exemple` : l'effacer remet tout à zéro.
- Musique d'ambiance : le fichier est dans `apps/web/public/ambiance.mp3`, mais rien n'est codé. C'est à la session A de le faire.
- Un média dont l'identifiant commence par « / » est un fichier du site, pas une image Cloudinary. Le serveur doit renvoyer cette adresse telle quelle.
- `/api/sante` ne touche pas à la base, pour laisser Neon se mettre en veille.
- La base refuse un stock négatif et un avis publié sans texte ou sans accord (contraintes écrites à la main dans la migration).
- En production, `db:seed` ajoute seulement les catégories et les réglages.
- `npm run admin:create` affiche un message d'attente : la session B l'écrit à l'étape « Connexion ».

**Validé le 24 décembre 2026** (voir `docs/decisions.md`)
- Réponses de l'admin et erreurs `409`, catégories de départ, Node 26 en développement, vidéo au motif « FF » remplacée.
- `archiveLe` existe déjà dans `Product` et dans la première migration (`archive_le`).

## Session A, boutique
Commencée le 24 décembre 2026, branche `boutique`.

**Fait**
- Étape 1, cadre : en-tête, barre du bas, pied de page, transition en pile, bouton WhatsApp flottant.
- Étape 2, boutique et promos : recherche, catégories, tailles, couleurs, prix et tri dans l’adresse, cartes qui se réorganisent, deuxième photo.
- Étape 3, fiche produit : photo qui s’agrandit, galerie et zoom, couleurs, tailles, stock restant, guide, « Me prévenir », « Compléter la tenue », articles proches, partage.
- Étape 4, panier : quantités, retrait avec « Annuler », total qui défile, toasts, vol de la photo au premier ajout, connexion perdue. L’appareil garde des identifiants, jamais un prix.
- Étape 5, commande : livraison ou retrait, prénom, quartier, choix entre Wave, Orange Money et WhatsApp, mode lien ou mode manuel, panneau de la capture après un rechargement, « votre panier a changé ».
- Étape 6, accueil : rideau avec le logo (une fois par visite), trois vidéos, titre qui s’écrit, promos avec compte à rebours, nouveautés, duo, catégories, présentation, étapes, avis (cachés tant qu’il n’y en a aucun).
- Étape 7, À propos : couverture avec le nom derrière la tête, son texte, Miss Grand Bal 2025, parcours et infos pratiques. Une ligne vide reste cachée.
- Musique d’ambiance : carte « Un peu de musique ? », puis bouton fixe en bas à gauche. Chargée au toucher seulement, coupée quand la page est cachée, absente de l’admin.
- Étape 8, ruban : dessiné au défilement et fini en nœud, ruban défilant entre l’ouverture et les promos.
- Étape 9, visites : actions groupées et envoyées quand la page passe à l’arrière-plan (ou toutes les 15 secondes), numéro anonyme, provenance (« ?src=tiktok » dans un lien partagé), refus dans le pied de page.
- Finitions du 24 décembre : page `/conditions` (texte de la maquette, lien dans le pied de page, refus du suivi), bouton « Partager », champ « Quartier, ou ville et pays », icônes et `manifest.webmanifest`, bouton Musique à droite sur la fiche au téléphone.
- Accueil allégé : la page ne se dessine plus derrière le rideau, les vidéos attendent sa levée, et le ruban défilant ne dessine que les lettres utiles. À 820 px, sans carte graphique, on passe de 15 à 28 images par seconde.
- Parcours complets (WhatsApp, Wave, Orange Money, clavier seul, animations réduites) verts à 390, 820 et 1280 px avec les données d’exemple : aucun échec. Pas encore essayé avec le vrai serveur, ni sur un vrai téléphone.

**À savoir**
- Les tests de la boutique sont dans `apps/web/src/shop`, pour rester dans le dossier de la session. Playwright : `npx playwright test -c apps/web/src/shop/e2e`. Vitest : `npx vitest run --dir src/shop`, depuis `apps/web`. `npm run check` et `npm run e2e` les lancent aussi, ces derniers sur le site construit. Un seul `npm run e2e` à la fois sur le PC : les ports 5174 et 5175 sont fixes.
- Le contrat ne donne pas la liste des tailles et des couleurs en ligne. Le panneau « Filtrer et trier » lit donc chaque fiche à son ouverture. À remplacer par un champ de `GET /api/products` si le catalogue grossit.
- Le message « Me prévenir » est écrit dans la boutique : `packages/shared` n’en a pas.

**Il manque, de Gnagna**
- Le texte de vrais avis, avec l’accord des clientes : la section reste cachée. Dès réception, à saisir dans l’admin.

## Session B, serveur
## Session C, admin
## Assemblage
**À faire, demandé par Fallou le 24 décembre 2026**
- « À porter à deux » ne doit pas dépendre d’articles fixes : prendre les articles reliés par « Compléter la tenue », et cacher la section s’il n’y en a pas. Aujourd’hui, `apps/web/src/shop/accueil/ADeux.tsx` relie deux photos à quatre adresses d’articles écrites dans le code.
- Le serveur doit envoyer une adresse lisible pour les vidéos d’accueil. La boutique lit `accueil.videos[].id` tel quel : un identifiant Cloudinary seul ne se lit pas.
- La fluidité de l’accueil est à mesurer et à améliorer, surtout à 820 px, sur une vraie tablette et un vrai téléphone. Point de départ à 820 px, sur le PC de travail sans carte graphique : 28 images par seconde une fois l’accueil ouvert (15 avant), 13 à 37 pendant le rideau (6 à 17 avant), avec d’autres programmes ouverts. Pistes : le zoom et la teinte sur trois vidéos à la fois, le ruban défilant.

**À savoir**
- `playwright.config.ts` et `apps/web/vite.config.ts` changent aussi sur la branche `admin` : garder les tests des deux sessions.
- La base déjà remplie ne change pas avec `npm run db:seed` : y écrire depuis l’admin, page À propos, les zones (« Partout dans le monde »), le délai (« En moins de 24 h au Sénégal »), le prix de la livraison (« Fixé par le livreur, selon l’endroit ») et les horaires (« 24 h sur 24, 7 jours sur 7 »).
- Plan du site : le serveur n’est pas sur la branche `boutique`. Ajouter `/conditions` à la liste des pages de `planDuSite`, dans `apps/api/src/services/partage.ts`, et à son test `apps/api/test/partage.test.ts`.
- Tablette (820 px) : sur la fiche, le bouton Musique couvre une partie des tailles avant le défilement. À décider.

## En attente de Gnagna
- Lien Wave Business et compte marchand Orange Money (prévus sous deux jours)
- 15 produits avec photos, prix et stock
- Accord des deux personnes filmées, et du photographe
- Trois vrais avis
- Nom de domaine
