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
## Session B, serveur
Terminé le 24 décembre 2026, sur la branche `serveur`. Les 9 étapes du prompt sont faites, avec 101 tests.

**Fait**
- Toutes les routes du contrat, pour la boutique et l'admin, et les tâches de l'heure.
- `npm run admin:create` : crée le compte vendeuse, ou change son mot de passe et déconnecte ses appareils.
- Aperçu de partage dans `/produit/:slug`, `sitemap.xml`, `robots.txt`.
- Essai du site construit, en mode production, sur une base locale : commande, capture, stock et aperçu.

**À faire avant de lancer cette branche**
- Fait sur Neon le 24 décembre 2026 : `npm run db:deploy` a ajouté la colonne `retire` à `order_items`. Elle note les pièces vraiment retirées, pour qu'une annulation rende exactement ce nombre. À refaire sur toute autre base ; sans elle, les commandes échouent.
- `npm install` : nouveau paquet `@node-rs/argon2`, demandé par la règle du serveur.
- `npm run admin:create`, dans un vrai terminal comme PowerShell.

**Base de test**
- Les tests n'utilisent jamais Neon. Ils lancent un PostgreSQL privé avec les programmes déjà installés sur le PC (version 14), dans `node_modules/.cache/pg-test`. Ailleurs, donner `TEST_DATABASE_URL` : un serveur où l'on peut créer des bases.

**À savoir pour la session A**
- Visites : pour `WHATSAPP_OUVERT` et `PAIEMENT_OUVERT` après une commande, mettre la référence (`GNA-0042`) dans `detail`. C'est ce qui relie la visite à la commande.
- Une commande en `RETRAIT` est refusée (`champs.mode`) si `retrait` est `null` dans `/api/settings`.
- Erreur en plus du contrat : `429`, code `TROP_DE_DEMANDES`, avec un message affichable.
- Un article masqué ou inconnu donne une page en code 404, mais le site s'affiche quand même.

**À savoir pour la session C**
- Stock dans la fiche : une taille existante envoie `id` et `changement` (+2, -1 ou 0), jamais `stock`. Une nouvelle taille envoie `stock`, sans `id`. Voir `docs/contrat-api.md`. Une taille retirée puis remise dans la même saisie garde son `id`.
- Photos : envoyer à Cloudinary exactement `file`, `folder` (= `dossier`), `timestamp`, `api_key` et `signature`. Tout autre paramètre invalide la signature.
- Les photos et vidéos des réglages arrivent en adresses affichables. Le formulaire peut les renvoyer telles quelles, ou envoyer un nouvel identifiant.
- Supprimer une catégorie : `nombre` compte aussi les articles à la corbeille.
- Erreurs en plus du contrat : `401 CONNEXION_REFUSEE`, `403 ORIGINE_REFUSEE`, `429 TROP_DE_DEMANDES`, `503 ENVOI_INDISPONIBLE` (Cloudinary pas réglé).

**Choix faits quand le contrat ne disait rien**
- Limite de 10 commandes par heure : par appareil (adresse et navigateur), plus 60 par adresse, car des clientes d'un même opérateur partagent la même. Seule une empreinte reste en mémoire, rien en base.
- Session de 30 jours. Mot de passe de 10 caractères au moins.
- Visites sur 7 ou 30 jours : visiteuses distinctes. Une cliente venue 3 jours compte une fois dans `visiteuses`, et chaque jour dans `parJour`.
- L'écart sur 30 jours : `daily_stats` garde chaque jour une ligne « 30 jours », avec les visiteuses distinctes des 30 derniers jours, car le détail d'avant est effacé.
- Provenances : TikTok, Snapchat, WhatsApp, Google, Instagram, Facebook, direct, sinon « Autre ».
- Listes limitées : 500 commandes, 200 visiteuses, 100 alertes, les plus récentes. La recherche porte sur toutes les commandes.

**Pas vérifié**
- Le vrai Cloudinary (envoi et effacement) : essayé seulement avec de fausses réponses.
- L'aperçu dans WhatsApp, sur un vrai téléphone et avec le vrai domaine.
- PostgreSQL 14 pour les tests ; la version de Neon peut être différente.
- Node 22, comme pour le socle.

**Manque connu**
- Une photo retirée d'un article reste sur Cloudinary, pour que « Annuler » marche. Seule la corbeille efface les photos.

## Session C, admin
Commencée le 24 décembre 2026, branche `admin`.

**Fait**
- Étape 1, connexion et cadre : page de connexion, déconnexion, quatre onglets, cloche relue toutes les 30 secondes, tableau de bord, « Voir ma boutique ».
- Étape 2, produits : liste, recherche, stock avec « Vendu », masquer, dupliquer, supprimer, corbeille avec « Remettre ». Chaque geste s’annule depuis son toast.
- Étape 3, fiche produit : Photos, Infos, Tailles. Photos réduites sur l’appareil (1 600 px), envoyées deux à la fois pendant la saisie, avec progression et reprise au retour du réseau. Ordre au doigt ou au clavier, nouvelle catégorie sur place, couleurs, aperçu, brouillon gardé (photos comprises). Le stock d’une taille existante part comme un changement. Un produit complet demande 13 touchers.
- Étape 4, promos (`/admin/promos`) : les promos en cours, avec prolonger et arrêter. Nouvelle promo sur un ou plusieurs articles : −10, −20, −30, −50 %, une autre réduction ou un prix, avec un dernier jour facultatif. Le nouveau prix s’affiche avant d’enregistrer. « Annuler » remet chaque article comme avant.
- Étape 5, commandes (`/admin/commandes`) : les paiements à vérifier puis les nouvelles en premier, recherche par référence ou prénom, un filtre par statut, « Paiement attendu » à part. « À vérifier » affiche en grand le montant exact à chercher dans Wave ou Orange Money, rappelle qu’une capture peut être fausse, puis « Pas reçu » ou « Argent reçu ». Le toast propose « Annuler » quand `PASSAGES` permet de revenir : pas après « Argent reçu », « Pas reçu » ni « Livrée ».
- Étape 6, catégories (`/admin/categories`) : créer, renommer, monter, masquer, image, guide des tailles. Supprimer demande où ranger les produits, corbeille comprise. « Annuler » recrée la catégorie avec sa place, son guide et ses produits.
- Étape 7, À propos (`/admin/apropos`) : tous les champs du contrat, photo, pourcentage complété et liste de ce qui manque.
- Étape 8, témoignages (`/admin/temoignages`) : message WhatsApp prêt (1, 2 ou 3), réponse recopiée, publication refusée sans accord ni texte, masquer, supprimer. Une commande livrée mène à son avis.
- Étape 9, réglages (`/admin/reglages`) : numéro WhatsApp, numéro de paiement, bénéficiaire, lien Wave vérifié par `lienWaveValide` avec un encadré d’aide, état d’Orange Money, seuil de stock, réseaux. Un champ de paiement ou le numéro WhatsApp redemande le mot de passe. Accueil du site : phrases et vidéos (ajouter, ordonner, lier, retirer), avec une image d’attente tirée de la vidéo.
- Étape 10, visites et journal (`/admin/visites`) : aujourd’hui, 7 ou 30 jours, parcours, provenances, produits vus, mis au panier et commandés. L’écart avec la période précédente reste caché tant qu’elle vaut 0. Journal par jour, provenance ou « panier rempli sans commande », puis le détail d’une visiteuse, relié à sa commande.
- Après un refus, l’écran va jusqu’au premier message d’erreur : il ne reste jamais caché sous les boutons.

**À savoir**
- Les tests de l'admin sont dans `apps/web/src/admin`. `npm run check` et `npm run e2e` les lancent avec les autres, à 390, 820 et 1280 px. L'admin seul : `npx playwright test -c apps/web/src/admin/e2e`.
- Deux textes communs : `detailTaille` (`packages/shared`) écrit « taille M » ou « taille unique », et `cite` (`src/ui`) met les guillemets avec des espaces insécables. Un nom d'article est masculin ou féminin : aucun mot ne s'accorde avec lui.
- Une alerte attend la fin du message en cours, pour ne pas emporter son bouton « Annuler ».
- « Annuler » n’est pas proposé après « Argent reçu », « Pas reçu » et « Livrée » : `PASSAGES` n’a pas de retour vers « À vérifier » ni vers « Confirmée ». Une commande annulée peut se rouvrir.
- Annuler la suppression d’une catégorie la recrée. Si elle avait été renommée avant, son adresse (`?categorie=…`) change.
- Une vidéo d’accueil de plus de 15 secondes ou de 60 Mo est refusée, avec une explication. Limites validées, voir `docs/decisions.md`.
- Avec les données d'exemple, une photo ajoutée vit le temps de la page : elle disparaît après un rechargement.

**Pas encore vérifié**
- Un vrai envoi vers Cloudinary : essayé seulement avec un faux Cloudinary, qui contrôle les champs et la signature.
- L’emplacement et la forme du lien dans l’app Wave Business : aucune page officielle ne les décrit. L’encadré reste donc général, à préciser avec l’app sous les yeux.
- L’admin sur un vrai téléphone.

## Assemblage
- La branche `boutique` change aussi `playwright.config.ts` et la ligne `include` de `apps/web/vite.config.ts`. À la fusion : garder les projets de la boutique et ceux de l'admin, avec un seul site construit (port 5175), et la ligne `include` de `main`, qui couvre déjà `src/shop/test`.
- La boutique a ses propres `detailTaille` et « … » : à remplacer par `detailTaille` de `packages/shared` et `cite` de `src/ui`.

## En attente de Gnagna
- Lien Wave Business et compte marchand Orange Money (prévus sous deux jours)
- 15 produits avec photos, prix et stock
- Zones de livraison, échanges, horaires de réponse
- Accord des deux personnes filmées, et du photographe
- Trois vrais avis
- Nom de domaine
