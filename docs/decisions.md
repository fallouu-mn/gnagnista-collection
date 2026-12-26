# Décisions déjà prises

## Versions imposées

Vérifiées le 23 décembre 2026. Elles s'installent ensemble sans conflit.

| Paquet | Version | Pourquoi |
| --- | --- | --- |
| Node.js | 26 pour développer, 22.22 ou plus (branche 22) pour la vérification avant la mise en ligne | React Router 8 et Prisma exigent au moins 22.22 |
| `prisma`, `@prisma/client`, `@prisma/adapter-pg` | **7.10.1 exactement, les trois** | `npm i prisma` installe la 8.0.1, mais le client est encore en 7.10.1 |
| `typescript` | **6.0.3 exactement** | `typescript-eslint` ne prend pas encore en charge la 7 |
| `react`, `react-dom` | 19 | |
| `react-router` | 8 | |
| `vite`, `vitest` | 8 et 5 | |
| `tailwindcss`, `@tailwindcss/vite` | 4 | Réglages dans le CSS, avec `@theme` |
| `motion` | 15 | Import depuis `motion/react` |
| `express`, `zod` | 5 et 4 | |

Ces versions sont récentes. Si une fonction ne répond pas comme prévu, lis les types dans `node_modules` ou la documentation avant d'essayer au hasard.

## Choix techniques

- **Un seul service** : Express sert `/api/*`, puis le site construit par Vite. Pas de CORS, un seul cookie, un seul hébergement.
- **Base de développement** : Neon. Pas de Docker, trop lourd pour un PC de 8 Go.
- **Données d'exemple** : `packages/shared/src/exemples.ts` contient les 5 produits de la maquette. Le site tourne avec, sans serveur, quand `VITE_MOCK=1`.
- **Référence** : `GNA-0042` vient du numéro automatique de la commande.
- **Jeton de commande** : 32 octets au hasard, donnés à la cliente une seule fois. La base ne garde que son empreinte. Sans lui, personne ne peut lire ou changer une commande avec sa référence.
- **Commande et message** : la référence existe avant l'ouverture de WhatsApp, car la cliente peut modifier le message.
- **Accès vendeuse** : une icône de compte dans l'en-tête de la boutique, à toutes les tailles. À la connexion, l'admin écrit `gc-vendeuse=1` dans `localStorage`, et l'efface à la déconnexion. La boutique lit cette valeur seulement pour afficher le point rose. Elle ne donne aucun droit : seule la session du serveur compte.
- **Couverture À propos** : `gnagna.jpg` puis `gnagna-silhouette.webp` superposées, avec le nom entre les deux. Si la vendeuse change la photo, on passe au portrait en arche.

## Décisions du 24 décembre 2026

- **Catégories de départ** : Ensembles, Robes, Jupes. Cela remplace « Robes, Jupes et T-shirts » du cahier des charges.
- **Réponses de l'admin** : les formes de `packages/shared/src/contrat.ts` et `schemas-admin.ts` sont validées. `docs/contrat-api.md` les résume.
- **Node** : on développe sous Node 26. Avant la mise en ligne, `npm run check`, `npm run build` et `npm run e2e` repassent sous Node 22.
- **Motif « FF »** : la première vidéo d'accueil (`v1.mp4`) et son affiche (`p1.jpg`) sont remplacées, dans la maquette et dans le site. La vidéo actuelle montre la robe Awa léopard et mène à `/produit/robe-awa-leopard`. Le cadre part du haut de l'image, pour ne jamais couper la tête.
- **Musique d'ambiance** : `ambiance.mp3` est un morceau original. Ne le remplace pas par une chanson sans licence écrite. Les règles sont dans `.claude/rules/boutique.md`, le modèle dans la maquette.
- **Vidéo d'un article et « mise en avant »** : pas avant l'ouverture. Les champs restent dans le contrat, mais ni la fiche de l'admin, ni la boutique, ni le serveur ne les montrent. Une vidéo déjà enregistrée est conservée.
- **Vidéo d'accueil** : 15 secondes et 60 Mo au plus.
- **Vidéos par défaut** : tant que la vendeuse n'en a mis aucune, l'accueil montre les trois du site (`VIDEOS_DEPART`, dans `packages/shared/src/accueil.ts`). Elles ne sont écrites dans aucune base : une base vide ou vidée les montre aussi. Dès sa première vidéo, seules les siennes se voient. Un lien vers un article supprimé, masqué ou jamais créé mène à `/boutique`.
- **Prix d'une promo en pourcentage** : `prixReduit` de `packages/shared` est le seul calcul, arrondi au franc. Le serveur l'enregistre, l'admin le montre avant.
- **Rideau d'arrivée** : 1,8 s au plus (logo 1,1 s, montée 0,7 s), à chaque vrai chargement de l'accueil, actualisation comprise. Jamais sur une autre page, ni en revenant à l'accueil depuis le site. Un toucher ne le coupe pas. La page est alors toujours tout en haut, sur les vidéos : `rideau.js` efface la place gardée. Le bouton Retour ne recharge pas la page : pas de rideau, et la cliente retrouve sa place (`tenirLaPlace`). S'il se rejoue parce que le téléphone avait fermé la page, c'est accepté. Animations réduites : le logo est posé, puis tout s'efface en fondu, en 1 s. `apps/web/public/rideau.js` le pose et le lève seul, même si le code du site tarde. L'image principale part en premier, annoncée par le serveur ; les vidéos attendent qu'elle soit là et que le rideau soit parti.
- **Vidéos d'accueil sur tablette** : une seule à la fois, comme sur téléphone. Les trois volets côte à côte commencent à 1024 px. Sur une tablette couchée, une seule vidéo joue.
- **Prisma** : on reste en 7.10.1. `npm audit` signale `effect` et `mysql2`, qui viennent de l'outil en ligne de commande `prisma`. Vérifié dans le serveur en marche : ni `prisma`, ni `effect`, ni `mysql2` ne sont chargés. **À revoir après l'ouverture**, avec le passage à Prisma 8.

## Sujets sensibles

- **Ensemble à motif « FF »** : il ressemble au motif de Fendi. Il n'est pas dans les produits d'exemple. La vidéo d'accueil et l'affiche qui le montraient sont remplacées depuis le 24 décembre 2026. Ne le remets pas en ligne.
- **Témoignages** : Fatou Ndoye, Madeleine et Ndeye Fatou Laye Ndiang sont de vraies clientes. **Leurs avis sont reçus, avec leur accord pour les publier (24 décembre 2026).** Le texte n'est pas dans le code : la vendeuse le saisit dans Menu, Témoignages. N'en écris et n'en corrige aucun à leur place.
- **Chiffres de la maquette** : les noms, prix, stocks, commandes et visites y sont inventés. Ils servent aux essais, jamais en production.

## Finitions décidées le 24 décembre 2026

- **Page `/conditions`** : texte fixe dans le code, repris mot pour mot de la maquette. Il n'est pas modifiable dans l'admin. Lien dans le pied de page. Le lien pour refuser le suivi des visites s'y trouve aussi. Elle est dans le plan du site.
- **Livraison** : partout dans le monde. Le prix est fixé par le livreur, selon l'endroit : le site n'affiche aucune grille de prix et le total reste « hors livraison ». « Moins de 24 h » vaut pour tout le Sénégal (précisé ensuite par Fallou, le même jour). Le cahier des charges dit encore « Dakar et banlieue » : c'est cette ligne qui compte, y compris dans `/conditions`.
- **« Sold out »** : un article en ligne sans aucune pièce, dans aucune taille. Il reste dans la boutique et dans `/promos`, toujours en dernier quel que soit le tri, photo grisée, sans étiquette de promo. Sa fiche propose « Me prévenir de son retour » sur WhatsApp. L'accueil ne le montre ni dans les promos, ni dans les nouveautés, ni dans « À porter à deux ». Rien n'est enregistré : c'est le stock du moment, donc il redevient achetable dès qu'une pièce revient. Une taille vide, quand il en reste d'autres, dit toujours « Épuisé dans cette taille ».
- **Photo de la fiche** : le cadre part du haut de l'image, à toutes les tailles, pour ne jamais couper la tête.
- **Champ de livraison** : « Quartier, ou ville et pays ». Toujours obligatoire.
- **Bouton « Partager »** sur la fiche : partage du téléphone, sinon copie du lien `/produit/:slug`, avec un toast.
- **Icône** : couronne blanche sur rose, fichiers dans `docs/icones`, et `manifest.webmanifest`.
- **Mot de passe oublié** : plus tard, après l'ouverture. **Taille portée sur la photo** : abandonné.
- **Deux boutons, jamais reliés** : Musique ne touche qu'à la musique. Pause, sur l'accueil, arrête les vidéos et la bande défilante, avec le titre qui s'écrit ; son choix tient d'une page à l'autre, jusqu'au prochain chargement.
- **Couper la musique** : `pause()` tout de suite. Jamais par le volume : l'iPhone ne laisse pas un site le changer, et la musique ne s'arrêterait pas. L'icône suit le lecteur, pas la demande ; pendant le chargement, la note bat. Sur iPhone, la musique joue au volume du téléphone.
- **Vidéos refusées ou arrêtées par le téléphone** : l'image reste et les vidéos se suivent. Elles repartent au retour sur la page ou au premier toucher, sauf si la cliente a mis en pause. Le bouton dit ce que fait vraiment la vidéo.
- **Bouton Musique** : au téléphone, en haut à gauche, dans l'en-tête, sur toutes les pages. Sur tablette et ordinateur, en bas à gauche ; sur tablette, il passe à droite sur la fiche, pour ne cacher ni le prix, ni les tailles, ni le bouton d'achat. Le pied de page lui laisse la place, pour que la signature reste lisible.
- **Logos Wave et Orange Money** : `apps/web/public/paiement/pay-wave.webp` et `pay-om.webp`, utilisés tels quels, sans filtre ni autre couleur. Un seul composant, `LogoPaiement`, sert au choix du paiement, au panneau, au pied de page et aux commandes de l'admin.
- **« Elles en parlent »** : les avis font une trentaine de mots, avec des emojis. Texte de 28 px au téléphone à 44 px au plus sur ordinateur, jamais coupé. Un avis reste 7 secondes, ce qui remplace les 3 secondes du cahier des charges. Le compte s'arrête sous le doigt ou la souris, et repart de zéro ensuite. L'admin et le serveur acceptent 600 caractères.
- **Bouton Musique sur les avis**, sur tablette et ordinateur : il glisse à droite pendant que le bas de la section passe à sa hauteur, pour ne jamais cacher le nom de la cliente. Il s'arrête à côté du bouton WhatsApp.

## Mise en ligne, préparée le 24 décembre 2026

- **Render** : un seul service, décrit dans `render.yaml`, à Francfort. Offre payante `0.5c-512mb` : la gratuite endort le site.
- **Rien ne part tout seul** : un envoi sur GitHub ne met pas le site à jour. Il faut toucher « Manual Deploy ».
- **Base neuve** : les réglages de départ passent au démarrage du serveur, avant d'ouvrir le site, et ne s'écrivent que si la base n'a pas encore de réglages. Une catégorie supprimée par la vendeuse ne revient donc pas. Ils passent avant l'ouverture, car la première visite créerait des réglages vides.
- **Adresse du site** : `SITE_URL` si elle est remplie, sinon l'adresse donnée par Render (`RENDER_EXTERNAL_URL`). En production, le serveur refuse de démarrer sans l'une des deux.
- **Neon** : adresse directe, sans `-pooler`, car les migrations Prisma ne passent pas par le regroupement de connexions.

## Essai gratuit sur Render, décidé le 25 décembre 2026

- **Deux configurations** : `render.yaml` est l'essai gratuit, sans carte. `render-payant.yaml` attend. Depuis le 26 décembre 2026, une seule différence : `plan`. Le jour J ne change donc qu'une chose à la fois. Même nom de service dans les deux : on change d'offre sans perdre l'adresse, les variables ni les données, qui sont dans Neon et Cloudinary.
- **Base préparée au démarrage** : `PREPARER_BASE=1` lance les migrations et les réglages de départ avant d'ouvrir le site, seulement s'il en manque. En cas d'échec, le site ne démarre pas. Même méthode dans l'offre payante depuis le 26 décembre 2026, sans `preDeployCommand` : cette commande n'avait jamais tourné chez Render. Si deux serveurs démarrent ensemble, un verrou de PostgreSQL (`pg_advisory_xact_lock`) laisse passer le premier ; l'autre attend, puis trouve la base prête. Le verrou se rend seul si le serveur s'arrête.
- **Hors de Google** : `ESSAI=1` ajoute `X-Robots-Tag: noindex, nofollow` à chaque réponse. `robots.txt` reste ouvert exprès, sinon Google ne verrait pas la consigne. L'offre payante garde `ESSAI=1` : ouvrir le site à Google est la dernière étape du jour J, à part, en changeant la valeur dans `render.yaml`. Dans **Environment** seulement, la synchronisation suivante l'annulerait.
- **Deux visiteuses derrière Render** : la page `/essai` montre un code tiré de l'empreinte en mémoire, et compare avec l'adresse que Cloudflare donne à part. Rien n'est écrit. Render ne documente pas le nombre de relais : `RELAIS` le corrige sans changer le code. **Valeur : `RELAIS=3`**, le 26 décembre 2026 : `/essai` dit « Bon réglage » depuis deux connexions, avec deux codes différents. Elle est écrite dans `render.yaml` et `render-payant.yaml`, pour qu'une synchronisation du Blueprint la garde. Refaire `/essai` si on change d'offre ou si on ajoute un nom de domaine.
- **Compte de Gnagna** : `npm run admin:site` demande l'adresse de la base sans l'afficher.
- **Vidéos d'accueil et musique** : servies par Cloudinary en ligne, car Render limite le trafic à 5 Go par mois. Le serveur envoie lui-même les fichiers du site, puis redirige `/videos/…` et `/ambiance.mp3`. `?secours` redonne le fichier du site. Le contrat ne change pas. Sur le PC, rien ne part chez Cloudinary.

## Commandes et ventes, décidé le 25 décembre 2026

**Pas dans le site**, décidé par Fallou : ni remboursement, ni code promo, ni compte cliente, ni suivi de livraison. Un remboursement se règle sur WhatsApp, puis la commande s'annule si elle n'est pas livrée.

- **Téléphone** : obligatoire, gardé au format international (`+221771234567`). `packages/shared/src/telephone.ts` est le seul endroit qui le lit et l'affiche. Une commande passée avant n'en a pas.
- **Message non envoyé** : le site le demande, il ne le devine pas. Fermer le panneau n'est pas répondre. La question revient pendant une semaine. Après la confirmation ou l'annulation, « Envoi non confirmé » disparaît de l'admin.
- **« Écrire à la cliente »** : sur toute commande qui a un téléphone. Le message change selon l'état de la commande.
- **Date d'une vente** : celle de la confirmation. Une annulation défaite dans les 5 minutes la garde ; rouverte plus tard, la commande prend la date de sa nouvelle confirmation. Les commandes confirmées avant cette mise à jour ont la date de leur dernier changement.
- **Annuler une vieille commande** change le total du mois où elle avait été confirmée. C'est voulu.
- **Ventes hors du site** : dans leur propre table, `direct_sales`, au prix du moment. « Corriger le stock » n'y écrit rien. Les « Vendu » touchés avant cette mise à jour n'ont pas été notés, et ne se retrouvent pas.
- **Part des paiements** : le choix fait par la cliente sur le site. Si elle change d'avis sur WhatsApp, le site ne le sait pas.
- **Cliente effacée** : `prenom` vaut `null`, et la commande ne change plus de statut. Son avis reste, avec son nom, mais ne mène plus à la commande : il se supprime à part.

## Design et vitesse, décidé le 25 décembre 2026

- **Fiche, au téléphone et sur tablette** : la photo garde sa forme 3/4, entière, et la suivante dépasse. Sa hauteur est ce que laissent le nom, le prix, les couleurs et les tailles (`--photo` dans `shop.css`). La description et « Partager » passent après les tailles, à toutes les largeurs.
- **Boutique, au téléphone** : les catégories tiennent sur une ligne qui glisse. « Filtrer et trier » s'écrit « Filtrer ».
- **La photo de la fiche arrive avec la page**, comme l'affiche de l'accueil : le serveur l'écrit dans la page (`.photo-avance`), au téléphone et sur tablette, à la place exacte de la galerie. Si la galerie change de place ou de taille, change les deux ; un essai de la recette compare les deux cadres. Tant qu'elle sert, le fond de la page est transparent (`data-page`).
- **« Merci »** : rien n'en est gardé. Recharger la page ne le remontre pas.
- **Une page, un fichier** : `apps/web/src/shop/cadre/pages.ts`. La première visite ne charge que la page demandée ; les autres suivent deux secondes après, pour rester ouvertes sans réseau. Le serveur annonce le fichier de la page grâce à la liste de Vite (`dist/.vite/manifest.json`). Une nouvelle page s'ajoute aux deux endroits.
- **Motion** : seulement pour les panneaux, le panier, les messages et l'admin. Le reste de la boutique s'anime en CSS, ou avec `animate()` du navigateur. Ne l'importe pas ailleurs dans la boutique : il reviendrait dans le premier fichier. `useReduit()` remplace son `useReducedMotion()`.
- **« Aller au contenu »** est dans `index.html`, pas dans la boutique : un appui sur Tab avant l'arrivée du JavaScript était perdu.

## Comme la maquette, décidé le 26 décembre 2026

- **Bande sous les vidéos** : chaque mot suit la vague avec son propre `transform`, confié au téléphone. Avant, un script déplaçait un `textPath` : jusqu'à Safari 18.5, l'iPhone ne compte que les lettres déjà posées sur la courbe, le script attendait un compte jamais atteint, et la bande restait fixe. Ne reviens pas à un `textPath` animé. Un mouvement se vérifie sur des captures à 1 s d'écart, pas sur un attribut.
- **Exemple de message** : écrit dans `accueil/exemple.ts`, toujours visible, sans lien. Il garde la forme du vrai message, ligne vide après la référence comprise : un essai compare les deux.
- **Décor de « En promo »** : toujours la 2e vidéo du site, avec son image derrière. Il ne suit ni les articles, ni les vidéos choisies par la vendeuse.
- **« Vient d'arriver »** : la place qui reste au bout de la grille devient « Voir toute la collection ». Avec 5 articles, c'est la maquette.
- **Avis** : pas d'enregistrement sans l'accord de la cliente.
- **Ruban, sur une colonne (téléphone et tablette)** : il ne touche aucun texte. Il longe le bord et ne tourne que dans les espaces vides : sous le dernier article, et entre la dernière étape et le message (92 px). Demandé le 26 décembre 2026, essais à 360, 390, 414, 485 et 768 px.
- **Mieux que la maquette, gardé** : le ruban ne passe pas sur les étapes à 768 px, et rejoint le nœud sans coude sur ordinateur. Le titre des conditions tient sur deux lignes. Le nom d'une catégorie laisse toujours sa place à « Bientôt ».

## Mise à jour en direct, décidé le 26 décembre 2026

- **Un petit numéro** (`apps/api/src/version.ts`) change à chaque écriture qui peut se voir. Il est gardé en mémoire : le demander ne réveille pas la base Neon. Il repart de l'heure au démarrage, donc un redémarrage fait relire une fois.
- **Une route ajoutée plus tard** le change toute seule : c'est la réponse de tout envoi, sauf une courte liste, qui le fait bouger. Il change juste avant la réponse : quand Gnagna lit « Enregistré », c'est fait.
- **Chaque lecture** porte le numéro pris avant de lire la base (`X-Version`). Un changement fait pendant la lecture n'est donc jamais manqué.
- **La page ouverte** (`shop/cadre/useDirect.ts`) le demande toutes les 15 secondes si elle est visible, à chaque changement de page et au retour sur l'onglet. Le reste n'est jamais redemandé sans raison : `staleTime: Infinity`.
- **Promos** : le numéro change seul au début et à la fin d'une promo montrée.
- **La page ne saute pas** : `garderLaPlace.ts` recale la lecture avant le dessin, pareil partout. Les anciens Safari ne savent pas le faire, et Chrome l'oubliait sur téléphone. Le Safari récent le fait parfois quand même : on regarde alors s'il a déjà corrigé, pour ne pas le faire deux fois.
- **Avis** : celui que la cliente lit reste sous ses yeux quand un autre est publié ou retiré, et ses 7 secondes ne repartent pas.
- **Panier** : l'appareil garde maintenant le dernier prix vu, `prixVu`. Il sert seulement à dire « Nouveau prix », jamais à calculer. Si le panier change pendant la commande, la cliente repasse par lui avant de payer.
- **Session finie pendant une saisie** : l'écran reste derrière la page de connexion, et la saisie est là au retour.
- **Pas de WebSocket** : une demande toutes les 15 secondes suffit, et une connexion ouverte par cliente pèserait plus lourd sur l'offre gratuite.

## Nouveautés en vidéo, décidé le 26 décembre 2026

- **Le chemin** : le téléphone envoie droit à Cloudinary, en morceaux de 6 Mo signés par le serveur. Après une coupure, l'envoi reprend au dernier morceau arrivé. Le serveur ne voit jamais le fichier.
- **La durée** : lue sur le téléphone, puis demandée à Cloudinary (`video/explicit` avec `media_metadata=true` : sans ce mot, la réponse n'a ni durée ni codec). Trop longue, la vidéo est effacée tout de suite.
- **La version montrée** : 720p au plus, 30 images par seconde, H.264, qualité 80, 1 400 kbit/s au plus. Elle ne dépasse jamais 6 Mo pour 30 secondes : le poids est vérifié, et le débit baisse par petits pas s'il le faut.
- **Pourquoi `q_80`** : `br_` n'est qu'un plafond. Sans `q_`, monter le débit ne changeait presque rien (2,98 puis 3,15 Mo), et la dentelle restait lissée.
- **Changer la qualité plus tard** : modifier un des nombres en haut de `services/videos.ts`. Un numéro calculé sur ces nombres est gardé dans `reglage` : la tâche de l'heure refait les vidéos dont le numéro est ancien, depuis le fichier d'origine gardé chez Cloudinary. L'ancienne version reste en ligne jusque-là, et rien n'est refait au-dessus de 70 % du quota.
- **Une vidéo déjà légère** (H.264 et moins de 6 Mo pour 30 s, comme celles de TikTok) est servie telle quelle, avec `fl_original`. Sans ce mot, Cloudinary la refait de lui-même et livre deux fois plus lourd.
- **Rare exception** : un petit fichier que tous les téléphones ne lisent pas est refait. Il peut alors dépasser un peu son poids de départ, jamais les 6 Mo pour 30 s.
- **La vignette** est une image de la vidéo, choisie par Cloudinary (`so_auto`), en `f_auto`. Sans `f_auto`, l'adresse en `.jpg` rend une vidéo. Juste après l'envoi, elle répond 423 : le serveur l'attend avant de montrer la vidéo.
- **Le quota** se lit chaque heure et au démarrage (`services/quota.ts`). 70 % : une alerte par mois. 90 % : `economie`, les vidéos s'arrêtent seules et reviennent seules. Illisible : elles continuent, et c'est noté dans le journal. Les trois vidéos d'ouverture de l'accueil ne sont pas concernées.
- **Les vues** : un nombre par vidéo et par jour, compté quand la lecture commence vraiment. Ni la vendeuse, ni les robots, ni une cliente qui refuse le suivi.
- **La base** : quatre tables en plus, rien de changé dans les autres. L'alerte de quota a sa propre table, pour ne pas toucher à `notifications`.
- **Effacer** : une vidéo supprimée ou un envoi abandonné quitte Cloudinary après un jour.
- **Le lecteur** est dans l'adresse, `?video=`, par-dessus la page : le bouton Retour ferme, et la page retrouve sa place. Le lien partagé est `/video/:id`.
- **Un seul élément vidéo**, qui passe d'une vidéo à l'autre : l'iPhone lui garde le droit au son. Il est chargé à part, et la vidéo seulement au toucher.
- **La liste ne bouge plus** une fois le lecteur ouvert : une promo qui finit change le prix, elle ne retire pas la vidéo regardée.
- **Plus tard** : « Garder les 30 premières secondes ».

## Fin d'une promo, décidé le 26 décembre 2026

- **Le dernier jour est obligatoire.** Une seule règle, `erreurFin` dans `packages/shared/src/promos.ts` : le formulaire et le serveur l'appliquent, chacun avec son horloge. Les messages sont les mêmes.
- **Aujourd'hui compte** dans les boutons rapides : « 3 jours » donnés le 24 finissent le 26 à 23 h 59.
- **Ancienne promo sans date** : elle continue. La date est demandée quand la fiche change. Masquer, vendre, corriger le stock ou ranger dans une autre catégorie ne la demandent pas.
- **Promo finie** : elle n'est plus dans la fiche. Corriger l'article l'efface sans rien demander.
- **Copier un article** ne reprend qu'une promo encore en cours.
- **« Annuler »** sur une ancienne promo sans date rouvre l'écran avec son prix : il ne manque que la date.

## Photo d'une catégorie, décidé le 26 décembre 2026

- Dans la section noire de l'accueil, une seule photo par catégorie : celle choisie par Gnagna, jamais celle d'un article. Le serveur n'en envoie pas d'autre. **Autre choix que la maquette**, qui montre jusqu'à trois photos d'articles.
- Elle est facultative : sans photo, le nom reste seul et la ligne garde la même hauteur.
- Sans article, « Bientôt » s'affiche toujours : sur le bas de la photo jusqu'à 860 px, à côté sur ordinateur.
- À la création, seulement le nom. « Compléter » mène à la photo.

## À porter à deux, décidé le 25 décembre 2026

- **Rangement** : les duos sont dans `site_settings.accueil.aDeux`, donc sans migration. Une base d'avant n'a aucun duo : la section reste cachée jusqu'à ce que la vendeuse en ajoute un.
- **La règle** qui montre ou cache un duo est dans `packages/shared/src/duos.ts`, et nulle part ailleurs. Le serveur, l'admin et les données d'exemple s'en servent.
- **La place d'un bouton +** est en pour cent de la photo entière, pas du cadre : il reste sur la tenue à toutes les largeurs. `apps/web/src/ui/pointSurPhoto.ts` fait le calcul dans les deux sens. Changer le cadrage de la photo se fait là.
- **Une autre photo** remet les boutons à leur place de départ. L'admin montre la photo cadrée comme au téléphone.
- **Un seul duo visible** : son nom s'écrit en titre, sans bouton à toucher.
- **Réglages publics** : `GET /api/settings` ne donne pas les duos, pour ne pas dévoiler ceux qui sont cachés.

## Listes de l'espace vendeuse, décidé le 26 décembre 2026

- **La réponse du serveur prend tout de suite sa place dans la liste** (`poser`, dans `admin/donnees.ts`), avant la relecture. Trouvé par un parcours : une promo rouverte pendant la relecture montrait l'ancien prix, et « Annuler » le remettait.
