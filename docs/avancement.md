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
- Rien : les contrôles sont passés sous Node 22.24.0 le 24 décembre 2026, voir « Mise en ligne ».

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
- Avis longs : 28 à 44 px, 7 secondes chacun, pause au toucher et au survol. Essayé à 390, 820 et 1280 px avec 300 caractères et des emojis.

**À faire par Gnagna**
- Saisir les trois avis reçus dans Menu, Témoignages, une fois le site en ligne. D’ici là, la section reste cachée.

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
- Le vrai Cloudinary (envoi et effacement) : essayé le 25 décembre, voir « Mise en ligne ».
- L'aperçu dans WhatsApp, sur un vrai téléphone et avec le vrai domaine.
- PostgreSQL 14 pour les tests ; la version de Neon peut être différente.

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
- Un vrai envoi vers Cloudinary : essayé le 25 décembre, voir « Mise en ligne ».
- L’emplacement et la forme du lien dans l’app Wave Business : aucune page officielle ne les décrit. L’encadré reste donc général, à préciser avec l’app sous les yeux.
- L’admin sur un vrai téléphone.

## Assemblage

**Fait le 24 décembre 2026**
- `admin` et `boutique` sont dans `main`. Le site marche avec le vrai serveur (`npm run recette`), sans données d’exemple.
- « À porter à deux » montrait deux articles reliés par « Compléter la tenue ». Depuis le 25 décembre, la vendeuse choisit les duos : voir plus bas.
- Le serveur envoie bien une adresse lisible pour les vidéos d’accueil, vérifié avec un faux Cloudinary.
- Neon : zones « Partout dans le monde », délai « En moins de 24 h au Sénégal », prix « Fixé par le livreur, selon l’endroit », horaires, et la première vidéo mène à la robe Awa léopard. Le reste des réglages est identique, vérifié dans la même transaction.
- Logos de Wave et d’Orange Money : choix du paiement, panneau, pied de page, liste et détail des commandes de l’admin.
- « Sold out » : boutique, fiche, accueil, serveur et liste des produits de l’admin, où l’on peut remettre du stock, masquer ou supprimer. Testé avec les données d’exemple et avec le vrai serveur.
- Un second lien ouvert dans le même onglet commence en haut de la page. Avant, il reprenait la position de la page précédente.
- Le code du site part compressé en brotli.
- Le rideau (`apps/web/public/rideau.js`) et l’affiche de l’accueil arrivent avec la page, avant le code du site.

**Recette** (`npm run recette` : vrai serveur, PostgreSQL neuf sur le PC, faux WhatsApp, Wave et Cloudinary, écran de 390 px)

Ce qui passe :
- Total exact avec 3 articles dont une promo ; prix changé panier ouvert ; taille épuisée entre-temps ; panier gardé après fermeture du navigateur
- Prénom ou quartier manquant ; retrait sur place ; même article deux fois ; 10 ajouts de suite ; retirer puis « Annuler »
- « Plus que 2 » pour une seule taille ; nouvelle catégorie et nouvelle taille dans les filtres ; promo visible tout de suite puis expirée seule ; confirmer puis annuler et stock
- `/admin/products` sans connexion ; alerte de commande en 30 secondes ; « Pas reçu » rend les articles ; panneau de la capture après un retour
- Visite complète venue de TikTok, dans l’ordre et reliée à la commande ; suivi refusé
- Navigation rapide avec Retour ; animations réduites
- Balises de partage (titre, prix, photo) dans la page envoyée à WhatsApp
- Nouveau produit, catégorie, promo et texte À propos : visibles dans la boutique dès le chargement suivant

Ce qui demande un vrai téléphone, ou une vraie personne :
- L’aperçu d’un produit dans WhatsApp, une fois le site en ligne
- Un petit paiement réel par Wave puis par Orange Money, avec le nom de Gnagna Diouf
- L’ouverture depuis TikTok et Snapchat, puis WhatsApp
- La publication d’un produit en moins de 2 minutes (2 secondes par un robot, ce qui ne prouve rien)
- L’essai par 3 clientes sans aide
- Toute la liste sur un Android et sur un iPhone

Résultat : 28 essais sur 28. Avec les données d’exemple (`npm run e2e`) : 423 parcours réussis, aucun échec, 4 sautés car ils visent une autre taille d’écran.

« Retirer puis Annuler » à 1280 px : c’était un défaut du site, pas du PC. Au premier ajout, la photo vole vers le panier, puis « est dans votre panier » s’affiche. Si l’article venait d’être retiré, ce message effaçait « Annuler ». Un PC lent rendait le cas visible. Corrigé dans `Toasts.tsx` et `ajout.ts`, avec deux tests qui échouent sur l’ancien code.

**Performance**, sur le PC de travail (Core i5-5300U, autres programmes ouverts)

| Mesure | Avant | Après | Objectif |
| --- | --- | --- | --- |
| Accueil à 390 px, processeur ralenti 4 fois, page ouverte | 30 img/s | 59 img/s | 60 |
| Accueil à 390 px, pendant le défilement | 56 img/s | 56 img/s | 60 |
| Accueil à 820 px, page ouverte | 30 img/s | 53 img/s | 60 |
| Lighthouse mobile, accueil | 46 à 72 selon l’essai | 81, 81, 83, puis 70, 79, 83, 81 | 80 |
| Lighthouse mobile, boutique | 87 | 90 | 85 |
| Lighthouse mobile, fiche produit | 88 | 76 et 78 | 85, **non atteint** |
| Image principale de l’accueil, selon Lighthouse | 4,6 à 5,1 s | 2,1 à 2,7 s, une fois 4,0 s | 2,5 s |
| Durée du rideau | 2,8 s | 1,8 s | 1,8 s |

- « Avant » : le site au commit `685f937`, mesuré sur le même PC. Lighthouse compte l’image principale dès qu’elle est posée sous le rideau ; la cliente la voit quand il monte, entre 1,1 et 1,8 s.
- La fiche produit perd des points : l’ancien rideau, plus long, cachait le chargement de sa photo à Lighthouse. La photo et l’article partent maintenant avec la page. Pour aller plus loin, alléger le code du site.
- D’un essai à l’autre, le blocage mesuré varie du simple au double sur ce PC. À refaire en ligne avec PageSpeed Insights.
- Lighthouse 13.9.1 échoue (`NO_NAVSTART`) sur toute page qui porte `Cross-Origin-Opener-Policy`. L’en-tête reste sur le site ; il est retiré par un relais local, pour la mesure seulement.
- La boutique ne demande aucun fichier de l’admin : vérifié sur le réseau.

**Sécurité** : routes admin, jetons, limites, textes échappés et historique du dépôt relus, sans problème relevé. `npm audit --omit=dev` signale 4 alertes « high » dans `effect` et `mysql2`, dépendances de l’outil `prisma` 7.10.1, version imposée. Le serveur en marche ne les charge pas (vérifié). On reste en 7.10.1, à revoir après l’ouverture.

## Mise en ligne
Préparée le 24 décembre 2026. **Rien n’est déployé, aucun compte n’est créé.**

**Fait**
- Vrai Cloudinary, essayé le 25 décembre sur le PC : une photo et une vidéo envoyées par l’admin s’affichent dans la boutique, puis la tâche « corbeille » du serveur les efface (adresses en 404). Pas encore essayé depuis Render. Une vidéo d’accueil ou une image de catégorie remplacée reste sur Cloudinary : seule la corbeille des articles efface.
- `render.yaml`, valide selon le schéma officiel de Render. `docs/exploitation.md` : déployer, revenir en arrière, sauvegarder, restaurer, mot de passe. `docs/jour-j.md` : la liste de contrôle.
- Node 22.24.0, sans toucher au Node du PC : types, lint, 224 tests, `npm run build`, `npm run e2e` (432 parcours réussis, aucun échec, 4 sautés car ils visent une autre taille d’écran) et `npm run recette` (28 sur 28).
- Répétition du déploiement dans une copie propre du dépôt, sans `.env` : `npm ci`, construction, migrations, remplissage, démarrage, `/api/sante`.
- Base vide : après les migrations et le remplissage, 3 catégories, 1 ligne de réglages, et zéro ligne dans toutes les autres tables. Relancer ne change rien. Un test le garde (`apps/api/test/depart.test.ts`).
- Retour en arrière : l’ancien code démarre sur une base qui a une migration de plus. Sauvegarde et restauration essayées avec PostgreSQL 14, sur le PC.
- Deux défauts trouvés et corrigés : une catégorie supprimée serait revenue à chaque mise en ligne, et une première visite trop rapide aurait laissé des réglages vides.
- Captures à 390 px refaites avec le vrai serveur, produits d’exemple, dans `D:\captures-site`.

**Pas vérifié**
- Render et Neon eux-mêmes : tout a été répété sous Windows, avec PostgreSQL 14.
- L’adresse vue par le serveur derrière Render. Le serveur compte 1 relais, mais Render ne documente pas leur nombre. S’il est faux, toutes les visiteuses partagent la même limite. La page `/essai` le dit, et `RELAIS` le corrige.

**Essai gratuit, préparé le 25 décembre**
- `render.yaml` gratuit et `render-payant.yaml` à part. Base préparée au démarrage, site hors de Google, page `/essai`, `npm run admin:site`. Détail dans `docs/decisions.md` et `docs/exploitation.md`.
- 26 décembre : `render-payant.yaml` ne diffère plus que par l'offre. Vrai serveur démarré sur une base jetable, deux à la fois : base vide, base déjà prête, et premier serveur coupé en route. **Pas vérifié** : le passage en payant chez Render.
- Vidéos d’accueil et musique servies par Cloudinary, essayé pour de vrai : une première visite sort 0,85 Mo de Render au lieu de 5,35 Mo.
- Sous Node 22.24.0 : types, lint, 237 tests, recette 28 sur 28. Parcours : 437 réussis, 4 sautés, 1 échec de 14 ms sur la durée du rideau pendant une grosse copie de fichiers ; rejoué 12 fois au calme, 12 réussites.
- Démarrage gratuit répété dans une copie propre, sans `.env` : base sans aucune table, puis réveil. 224 Mo de mémoire au plus, pour 512 permis.
- Pas vérifié : Render lui-même (durée du réveil, nombre de relais), et la musique et les vidéos par redirection sur un vrai iPhone.

**À faire après l’ouverture**
- Effacer de Cloudinary les photos et vidéos remplacées : photo retirée d’un article, vidéo d’accueil et son image d’attente, image de catégorie. Garder un délai pour que « Annuler » marche, et ne jamais effacer un fichier utilisé ailleurs (copie d’article, catégorie, accueil, À propos), ni le dossier `gnagnista/site`.

## Commandes et ventes, 25 décembre 2026

**Fait** (le détail des choix est dans `docs/decisions.md`)
- Téléphone de la cliente : obligatoire, +221 par défaut, autres pays acceptés, retenu sur l’appareil. Dans la commande et le message WhatsApp, jamais dans les journaux.
- « Avez-vous envoyé votre message ? » au retour de WhatsApp. « Renvoyer le message » rouvre la même commande. Dans l’admin : « Envoi non confirmé » et « Écrire à la cliente ».
- « Vendu » note une vente hors du site au prix du moment. « Corriger le stock » est à part et ne note rien.
- Écran Ventes (`/admin/ventes`) et total du jour sur l’accueil de l’admin.
- Effacer pour toujours les informations d’une cliente, depuis une commande livrée ou annulée.
- `/conditions` : le téléphone est gardé, seulement pour suivre la commande.
- Un défaut trouvé par un test et corrigé : enregistrer la fiche d’un article pendant une vente du même article pouvait bloquer les deux demandes.

**Essais**
- Types, lint et 255 tests : tout passe.
- Recette, avec le vrai serveur et une base neuve : 30 sur 30.
- Parcours à 390, 820 et 1280 px : 464 réussis, 4 sautés (sans objet à cette taille), 1 échec sur le lien d’évitement au clavier à 390 px. Rejoué 12 fois, 12 réussites. Cause non établie.
- Démarrage gratuit répété dans une copie propre, sans `.env`. Base vide : ouvert en 21 s. Base avec 4 commandes, sans les 5 nouvelles migrations : ouvert en 5 s, commandes gardées. Réveil suivant : 1,3 s.
- Captures à 390, 820 et 1280 px (données d’exemple) dans `D:\captures-site`, fichiers 08 à 13.

**Pas vérifié**
- Render et Neon eux-mêmes, et le retour de WhatsApp sur un vrai téléphone.

**À faire sur le PC avant `npm run dev`** : `npm run db:deploy`, car la base de développement n’a pas encore les 5 nouvelles migrations.

## Design et vitesse, 25 décembre 2026

**Fait** (le détail des choix est dans `docs/decisions.md`)
- Bouton Musique : au téléphone, en haut à gauche, dans l’en-tête. La carte s’ouvre dessous et s’y range.
- Fiche : photo entière, tailles visibles sans défiler. Boutique : catégories sur une ligne, articles plus haut. Panier : « Total, hors livraison » et le montant ne se touchent plus.
- « Merci » avec le prénom, la référence et la suite, seulement après « Oui, c’est envoyé ». La troisième étape change pour un retrait.
- Panier vide, aucun résultat, page introuvable : un dessin, une phrase, un bouton.
- Rebond des tailles et des filtres, reflet de satin au chargement, total des ventes qui défile.
- `/conditions` : la visite est reliée à la commande pendant 30 jours.
- Une page, un fichier : le premier fichier passe de 198 à 126 ko compressés.
- Deux défauts trouvés et corrigés : l’image d’accueil disparaissait sous un fond blanc quand les réglages tardaient, et les tailles passaient sous le bouton d’achat sur tablette.
- Parcours au clavier qui échouait parfois : un vrai défaut du site. « Aller au contenu » n’arrivait qu’avec le JavaScript ; un appui sur Tab avant lui était perdu. Le lien est maintenant dans la page dès le départ.

**Vitesse** : Lighthouse mobile, vrai serveur local, 4 essais par version, à tour de rôle. Médiane, puis le plus bas et le plus haut.

| Page | Avant | Après | Objectif |
| --- | --- | --- | --- |
| Accueil | 80 (79 à 84) | 83 (78 à 87) | 80 |
| Boutique | 88 (88 à 92) | 91 (91 à 92) | 85 |
| Fiche | 83 (80 à 83) | 90 (89 à 93) | 85 |

L’accueil reste le plus juste : un essai sur quatre à 78. Aucun ajout n’a dû être simplifié ; seul le ruban qui défile, déjà là, a perdu un tiers de ses lettres, sans différence visible.

**Essais**
- `npm run check` : types, lint et 257 tests, tout passe.
- `npm run recette` : 31 sur 31.
- `npm run e2e` : 474 réussis, 10 sautés (sans objet à cette taille), aucun échec. Un premier passage avait 28 échecs : 27 car le PC manquait de mémoire et le serveur d’essai était tombé, 1 pour les tailles sur tablette, corrigé depuis.
- Captures à 390 et 1280 px dans `D:\captures-site`, avec 09-merci et 14 à 17 (pages vides, carte de la musique).

**Pas vérifié** : un vrai téléphone, un vrai lecteur d’écran, et la vitesse depuis Render.

## Duos, vidéos et corrections au téléphone, 26 décembre 2026

**Duos (« À porter à deux »)**
- La vendeuse les choisit dans Réglages, « Vidéos, duos et textes de l’accueil » : deux au plus, avec deux articles, un nom, une photo facultative et ses deux boutons à placer. Titre, phrase et interrupteur.
- Un article « Sold out », masqué ou supprimé : le duo disparaît, l’admin dit pourquoi, et il revient seul.
- Une base déjà en service n’a aucun duo : la section reste cachée jusqu’au premier.
- « Compléter la tenue » reste sur la fiche. La vendeuse y choisissait déjà les articles : fiche produit, étape Infos.
- Défaut trouvé et corrigé : une erreur en quittant l’accueil de l’admin pendant que les montants défilaient.

**Vidéos d’ouverture**
- Cause de leur disparition en ligne : elles n’existaient que dans la ligne de réglages de la base. Sans elle, ou vierge, il restait le fond rose. Reproduit sur une base jetable, vidée pendant que le site tournait : le site recrée une ligne vierge, et la préparation croit la base prête.
- Les trois vidéos sont maintenant dans le code. Mêmes fichiers que la maquette, sans motif « FF », 3,9 Mo en tout. Elles partent de Cloudinary, pas de Render.
- Essayé avec le vrai serveur sur trois bases jetables : neuve, vidée, et avec les articles d’exemple.

**Deux défauts d’affichage**
- « À porter à deux » : aucun prix sous le bouton WhatsApp, de 861 à 1 920 px.
- À propos : le nom garde une marge égale des deux côtés, de 320 à 760 px. La barre de défilement de l’ordinateur le poussait dehors.

**Corrections vues au téléphone**
- **Musique** : elle ne se coupait pas sur iPhone. Le site baissait le volume avant d'arrêter, et l'iPhone interdit à un site de changer le volume. Un toucher fait maintenant `pause()` tout de suite. L'icône suit le lecteur : touchers rapides, chargement, pause venue du téléphone. Page cachée ou téléphone verrouillé : silence.
- **Bande et vidéos** : elles avancent même avec « réduire les animations », la bande plus lentement. Le bouton pause arrête les deux, et ne touche jamais à la musique.
- **Voile** : une règle de style le décalait, il ne couvrait pas l'écran et disparaissait d'un coup. Il couvre, la vidéo change dessous, puis il sort de l'autre côté.
- **Rideau** : à chaque vrai chargement de l'accueil, jamais ailleurs, 1,8 s, sans être coupé par un toucher. Un fondu avec « réduire les animations ».
- **Vidéos** : elles repartent au retour sur la page et au premier toucher, sauf pause voulue. Lecture refusée : l'image reste, et la suivante arrive.

**Essais du 26 décembre** : `npm run check` (276 tests), 534 parcours à 390, 820 et 1280 px, et les 32 essais de `npm run recette` avec le vrai serveur. Le moteur de Safari, essayé sur l'ordinateur à 390 px : 27 contrôles sur 27.

**Pas vérifié** : la base de production (ni lue ni touchée), Render, un vrai téléphone (surtout la musique sur iPhone). Si la ligne de réglages est vierge, les textes d’À propos, TikTok et Snapchat manquent aussi : à remplir dans l’admin.

## Contrôle final avec la maquette, 26 décembre 2026

Maquette et site côte à côte, mêmes articles, à 390, 768 et 1 366 px, puis boutique vide sur une base jetable.

**Ce qui manquait**
- **Accueil vide** : la carte rose, le nœud, la bulle verte et le ruban sont toujours là.
- **Bande** : elle défile sur les anciens iPhone aussi. Cause et solution dans `docs/decisions.md`.
- **Boutons flottants** : ils se réduisent ou s'effacent au lieu de cacher un prix, un texte ou un bouton.
- **« En promo »** : la vidéo de fond ne dépend plus des réglages, une image reste derrière, et le bouton pause arrête aussi son zoom.
- **Petits rideaux** : ils attendent la photo. Une photo refusée laisse « Photo indisponible pour le moment ».
- **2e photo et duos** : dans Chrome, la photo cachée ne se chargeait qu'au moment de la montrer, d'où un cadre vide.
- **Grille** : sans trou de 1 à 8 articles. Sur ordinateur, un article seul n'avait plus de hauteur.
- **« Bientôt »** n'est plus coupé à côté de « Ensembles ».
- **Témoignages** : l'accord de la cliente est obligatoire pour enregistrer.
- **Alertes** : « Dernière pièce » au lieu de « Plus que 1 ».
- Petits écarts de taille, de graisse et d'interligne, et le lien « Espace vendeuse » du pied de page.

**Essais du soir** : `npm run check` : 280 tests. Navigateur : 598 réussis (208 dans l'espace vendeuse, 125 à 390 px, 134 à 820 px, 131 à 1280 px) et 27 non joués, parce qu'ils ne concernent pas cette largeur. Recette avec le vrai serveur : 34 sur 34. Boutique, espace vendeuse et recette ont aussi été joués à 1366 px. Le disque externe D: s'est coupé quelques secondes à 5 h 20 : l'essai en cours et la base d'essai ont été refaits à neuf.

**Pas vérifié** : un vrai iPhone, Safari 15, Render, la base de production, de vrais paiements Wave et Orange Money, un vrai envoi WhatsApp.

## Mise à jour en direct, 26 décembre 2026

Tout ce que Gnagna enregistre se voit sans déploiement et sans code : tout de suite sur une page neuve, en 20 secondes au plus sur une page déjà ouverte.

**Temps mesurés** : vendeuse et cliente en même temps, dans deux navigateurs, vrai serveur et base jetable. Le temps part de la réponse du serveur. Il dépend du moment de la demande suivante, toutes les 15 secondes : c'est `npm run recette` qui l'écrit à chaque fois.

| Changement | Page déjà ouverte | Page neuve |
|---|---|---|
| Article ajouté | 11,1 s | 0,5 s |
| Nom changé | 10,6 s | 0,4 s |
| Description changée | 10,1 s | 0,4 s |
| Prix changé | 9,6 s | 0,4 s |
| Photo retirée | 9,0 s | 0,4 s |
| Article masqué (fiche ouverte) | 8,6 s | 0,4 s |
| Article supprimé | 8,1 s | 0,3 s |
| Article remis depuis la corbeille | 14,8 s | 0,4 s |
| Taille ajoutée | 11,4 s | 0,4 s |
| Taille retirée | 10,7 s | 0,4 s |
| Stock changé (« Plus que 2 ») | 10,1 s | 0,5 s |
| Stock à 0 (« Sold out ») | 9,6 s | 0,4 s |
| Promo ajoutée | 8,7 s | 0,4 s |
| Date de fin de promo changée | 8,2 s | 0,3 s |
| Promo retirée | 7,8 s | 0,5 s |
| Catégorie créée | 11,2 s | 0,7 s |
| Catégorie renommée | 9,9 s | 0,6 s |
| Ordre des catégories changé | 9,0 s | 0,7 s |
| Catégorie supprimée | 8,2 s | 0,8 s |
| Avis publié | 7,8 s | 1,9 s |
| Page À propos changée | 5,6 s | 0,5 s |
| Duo ajouté | 11,2 s | 1,7 s |
| Vidéo du haut changée | 9,2 s | 0,6 s |
| Photo de Gnagna changée | 9,0 s | 0,5 s |
| Numéro WhatsApp changé | 7,3 s | 0,6 s |
| Lien Wave Business | prochaine demande de paiement : tout de suite | |
| Numéro Wave et Orange Money | prochaine demande de paiement : tout de suite | |

Le plus long, tous passages confondus : 15,1 s. Changer de page : moins de 3 s.

**Trouvé et corrigé en chemin**
- L'affiche de l'accueil pouvait rester ancienne une minute après un changement de vidéo.
- Une cliente qui gardait la page ouverte ne voyait rien avant une à cinq minutes, ou jamais sans bouger.
- Un article retiré pendant qu'il était dans un panier ouvert y restait.
- Une coupure de réseau pendant une relecture remplaçait la liste par une erreur : la liste reste.
- Un avis publié ou retiré déplaçait celui que la cliente lisait, et relançait ses 7 secondes.
- Sur le moteur du Safari récent, la page pouvait remonter tout en haut quand une promo disparaissait au-dessus, ou glisser de 78 px avec un titre qui monte.
- La session finie effaçait la saisie dans Réglages et À propos.

**Ce que Gnagna ne peut pas changer elle-même**
- La vidéo de fond de « En promo », la musique, le logo, les couleurs, les animations et la forme des pages.
- Les titres des sections de l'accueil, sauf celui de « À porter à deux », et les trois étapes avec l'exemple de message.
- Le texte des conditions, sauf la ville, le retrait et le numéro. **Il dit « moins de 24 heures » et « partout dans le monde » : si elle change ses délais ou ses zones dans À propos, ce texte est à corriger dans le code.**
- L'ordre des articles : le plus récent d'abord. L'ordre des avis : le plus récent d'abord.
- L'adresse d'une fiche ou d'une catégorie après un changement de nom, pour ne pas casser les liens partagés.
- Son e-mail et son mot de passe (`npm run admin:site`), et le compte marchand Orange Money (réglé chez l'hébergeur).

**Essais** : `npm run check` : 294. Parcours : 208 pour la vendeuse, 130 à 390 px, 139 à 820 px, 136 à 1280 px. Recette : 42, dont 8 en direct ; ces 8 rejoués à 1366 px. Moteur de Safari (iPhone 11 et 1366 px) : 5 parcours en direct sur 5, avec les données d'exemple. Les parcours dépendaient parfois de la vitesse du PC : cinq sont devenus plus justes (rideau, place au rechargement, vidéo relancée, conditions, avis).

**Pas vérifié** : Render, avec son vrai réseau et son réveil d'une minute après 15 minutes sans visite. Un vrai iPhone.

## Ruban et rideau, 26 décembre 2026

- Le ruban passait sur « Wave, Orange Money, ou tout dans la discussion. » et, plus haut, sur un prix de « Vient d'arriver ». Il ne touche plus aucun texte à 360, 390, 414, 485 et 768 px, avec des articles ou boutique vide.
- En bas de l'accueil, actualiser ouvrait le rideau au milieu de la page. Il s'ouvre toujours sur les vidéos.
- Trouvé en vérifiant le bouton Retour : sur le moteur du Safari récent, la place gardée glissait au retour, surtout après une actualisation. Corrigé.
- Trouvé par la recette : dans l'espace vendeuse, « Enregistrer » restait actif pendant que le téléphone réduisait une photo (À propos, catégorie, duo). Un toucher rapide gardait l'ancienne photo. Le bouton dit maintenant « Envoi… » dès le choix.

## Photo des catégories, 26 décembre 2026

- L'accueil montrait jusqu'à trois photos d'articles à côté du nom d'une catégorie. Il montre maintenant la seule photo choisie par Gnagna, ou le nom seul. Vérifié à 360, 390, 768 et 1366 px, avec 1, 3 et 8 catégories et des noms longs.
- Une catégorie sans article dit « Bientôt », avec sa photo si elle en a une. Avant, la photo restait cachée.
- Changer ou retirer la photo se voit seul sur l'accueil déjà ouvert.

## Fin des promos et « Menu », 26 décembre 2026

- L'onglet « Plus » de l'espace vendeuse s'appelle « Menu ». Son adresse ne change pas.
- Le dernier jour d'une promo est obligatoire, dans la fiche et dans la page Promos, avec trois boutons rapides. Le serveur vérifie la même chose.
- Le soir venu, l'article reste en ligne à son prix normal et quitte la page Promos et « En promo ». Les pages ouvertes et le panier suivent seuls : essayé dans la recette, avec le vrai serveur.
- Trouvé en chemin : si le réseau coupait pendant l'envoi d'une nouvelle date, l'écran pouvait la croire enregistrée. Corrigé.

## Nouveautés en vidéo, 26 décembre 2026

Fusionnée dans `main` le 26 décembre 2026. La branche `videos` reste sur GitHub.

**Mesuré avec le vrai Cloudinary, sur une base jetable**

| Vidéo | Envoyée | Montrée | Prête en |
| --- | --- | --- | --- |
| 20 s, venue de TikTok | 1,39 Mo | 1,39 Mo, le même fichier | 1 s |
| 30 s, 1080 x 1920, tout bouge (le pire cas), sans son | 65,4 Mo | 5,3 Mo à 1 400 kbit/s, 5,7 Mo à 1 500 | 18 s |
| 20 s, 2160 x 4096, une robe qui danse (vidéo libre, Pexels 6752228) | 53 Mo | 3,63 Mo | 12 s |
| 49 s | 3,66 Mo | refusée et effacée, avec le bon message | |

- Image jugée sur la vidéo Pexels : visage, tissu et mouvement comparés à l'original. Le premier réglage lissait la dentelle, il a été changé.
- Une vidéo mise en ligne avec un ancien réglage s'est refaite toute seule en 9 s, sans nouvel envoi.
- Préparer 30 s de vidéo coûte environ 0,5 % de l'offre gratuite du mois (calculé). Refaire 20 vidéos : environ 10 %.
- Envoi de 65 Mo en morceaux : 45 s sur la connexion du PC. Quota lu : 5 % pris. Tous les essais sont effacés de Cloudinary.
- Trouvé par ces essais, et corrigé : Cloudinary ne donnait pas la durée, refaisait les petites vidéos en deux fois plus lourd, et n'avait pas encore l'image de la vignette juste après l'envoi.

**Fait**

- Le serveur, la base (quatre tables en plus), et Menu > Vidéos.
- L'accueil : la section après « Vient d'arriver », cachée sans vidéo. Aucune vidéo ne se charge avant un toucher.
- Le lecteur : glisser, son, pause, partage, « Commander » sans quitter la vidéo, « Sold out », « Demander sur WhatsApp ». Un lien partagé s'ouvre sans rideau. La musique se tait si la vidéo a du son, et reprend à la fermeture si elle jouait avant.
- Promos : la rangée « En vidéo ». Quand la promo finit, tout disparaît seul, même pendant la lecture.
- Recette, avec le vrai serveur : de l'envoi à la commande, puis la suppression.

**Essais** : `npm run check` : 346. Parcours : 735 sur 735, en une fois. Recette : 45 sur 45. Un parcours a trouvé un défaut plus ancien, corrigé : avec une connexion lente, « Annuler » pouvait remettre un prix promo trop ancien.

**Pas vérifié** : un vrai iPhone et un vrai Android, les navigateurs de TikTok et de Snapchat, une vidéo prise par le téléphone de Gnagna, et Render. Le moteur de Safari sur PC lit les vidéos très lentement : il montre que ça marche, pas que c'est fluide.

## En attente de Gnagna
- Lien Wave Business et compte marchand Orange Money (prévus sous deux jours)
- 15 produits avec photos, prix et stock
- Accord des deux personnes filmées, et du photographe
- Nom de domaine
