# Cahier des charges — Gnagnista Collection

Copie du 23 décembre 2026. La maquette décide de l'apparence, ce document décide des règles.

Gnagnista Collection est une boutique de vêtements en ligne : la cliente découvre la marque, remplit son panier, puis envoie sa commande avec le total sur WhatsApp. La vendeuse gère seule ses produits et ses promos depuis un espace admin.

## Périmètre

La V1 couvre tout le trajet entre la découverte d’un vêtement et la commande sur WhatsApp. La plupart des visites devraient venir d’un lien partagé et s’ouvrir sur un téléphone : on conçoit donc d’abord pour mobile.

**Inclus dans la V1**

- Une page d’accueil animée, avec le logo et les vidéos de la marque
- Un catalogue avec recherche, filtres et tri
- Des fiches produit avec photos, tailles, couleurs et stock
- Les promos, affichées en premier
- Un panier conservé sur l’appareil, sans création de compte
- L’envoi de la commande sur WhatsApp, avec le détail et le total
- Un espace admin pour la vendeuse
- Des notifications dans l’admin : commandes, stock bas, fin de promo
- Le guide des tailles, « Me prévenir », le compte à rebours des promos et « Compléter la tenue »
- Le nombre de visiteuses et le journal de leurs actions, dans l’admin
- Le paiement par Wave ou Orange Money, confirmé par une capture d’écran sur WhatsApp

**Exclu de la V1**

- Le paiement par carte et la confirmation automatique des paiements
- Les comptes clientes et la liste de favoris
- Le calcul automatique de la livraison : son prix se fixe dans la discussion WhatsApp
- La version anglaise
- Les notifications par e-mail ou par SMS

## Parcours d’achat

La cliente passe du catalogue à WhatsApp sans créer de compte, avec trois champs à remplir : prénom, téléphone et quartier.

```
Accueil ou lien > Catalogue > Taille et couleur > Panier > Infos
  > Prix et stock à jour ?  non : retour au panier corrigé
  > oui, commander sur WhatsApp : référence créée > WhatsApp > la vendeuse confirme > le stock diminue
  > oui, payer : app Wave ou Orange Money > capture > articles réservés > WhatsApp > la vendeuse vérifie l'argent > confirmée
```

Si un prix ou un stock a changé, la cliente revient à son panier corrigé. Elle peut payer tout de suite par Wave ou Orange Money, ou régler plus tard avec la vendeuse. La vente se conclut toujours dans la discussion, où se fixe aussi la livraison.

Tout ce que la vendeuse enregistre se voit sans déploiement : tout de suite sur une page neuve, en 20 secondes au plus sur une page déjà ouverte, sans la faire sauter ni effacer ce que la cliente écrit.

## Pages de la boutique

### Accueil

Dans l’ordre de défilement :

1. Ouverture en 3 vidéos des collections, avec le logo, une phrase et un bouton « Voir la collection »
2. Promos en cours, en carrousel à faire glisser ; la section disparaît s’il n’y en a aucune
3. Nouveautés : les 8 derniers produits publiés
4. « Nouveautés en vidéo » : les 10 vidéos les plus récentes ; la section disparaît s’il n’y en a aucune
5. « À porter à deux » : un ou deux duos choisis par la vendeuse ; la section disparaît s’il n’y en a aucun à vendre
6. Catégories : le nom en grand, avec la photo choisie par la vendeuse si elle en a mis une. Jamais la photo d’un article
7. L’histoire de Gnagnista Collection, avec une grande photo
8. Comment commander, en 3 étapes : choisir, envoyer, recevoir
9. Pied de page : WhatsApp, TikTok, Snapchat, zones de livraison, conditions d’échange

### Nouveautés en vidéo

Pour la cliente :

- Des vignettes verticales 9:16, la plus récente d’abord. Ce sont des images : la vidéo ne se charge qu’au toucher.
- Un toucher ouvre la vidéo en plein écran. On glisse pour passer à la suivante. Le son est coupé au départ, avec un bouton pour l’entendre. La musique du site se met en pause, et revient à la fermeture si elle jouait avant.
- En bas, chaque article a sa photo, son nom, son prix et « Commander » : la taille, puis le panier, sans quitter la vidéo. « Sold out » s’il n’y a plus de pièce. Sans article, « Demander sur WhatsApp ».
- Chaque vidéo a son lien à partager.
- **Promo** : elle reste sur l’article, une vidéo n’a jamais son propre prix. La vignette montre la plus forte réduction. Dans la vidéo, chaque article garde son ancien prix barré, son prix promo et son dernier jour. La page Promos a une rangée « En vidéo ». À la fin de la promo, tout disparaît seul, même sur une vidéo ouverte.

Pour la vendeuse, dans Menu > Vidéos :

- 30 secondes au plus, 31 acceptées. La durée est lue sur le téléphone avant l’envoi, puis par le serveur. 100 Mo au plus.
- L’envoi montre sa progression et reprend tout seul après une coupure.
- 0 à 3 articles, un titre court facultatif. Publier, modifier, masquer, supprimer avec « Annuler ». 20 vidéos en ligne au plus.
- Elle voit les vues sur 30 jours. Une cliente qui a choisi « Refuser le suivi » n’est pas comptée.

L’offre gratuite de Cloudinary a une limite par mois. À 70 %, une alerte prévient la vendeuse. À 90 %, les vidéos s’arrêtent pour laisser la place aux photos : toucher une vignette ouvre l’article, ou WhatsApp sans article.

### À porter à deux

- La vendeuse compose un ou deux duos dans Réglages, « Vidéos, duos et textes de l’accueil ». Pour chacun : deux articles, un nom court comme « Rouge et marine », et une photo facultative des deux tenues ensemble.
- Sans cette photo, celles des deux articles se montrent entières, côte à côte : aucune tête n’est coupée.
- Un bouton + sur chaque tenue mène à l’article. Sur sa photo, la vendeuse le place en le faisant glisser ; il a une bonne place dès le départ.
- Le titre et la phrase se changent. Un interrupteur cache la section.
- Si un des deux articles est « Sold out », masqué ou supprimé, le duo quitte l’accueil et l’admin dit pourquoi. Il revient tout seul avec le stock.
- « Compléter la tenue » est à part : elle reste sur la fiche, et ne sert pas ici.

### L’ouverture en 3 vidéos

Les 3 vidéos sont la première image de la marque : elles montrent les vêtements portés, en mouvement.

- **Sur téléphone** : une vidéo remplit l’écran. Elle laisse la place à la suivante après 6 à 8 secondes, ou quand la cliente fait glisser l’écran.
- **Sur ordinateur** : les 3 vidéos se tiennent côte à côte, comme trois miroirs de cabine. Chacune s’élargit à son tour.
- **Passage d’une vidéo à l’autre** : un voile rose traverse l’image, comme un tissu qu’on tire.
- **Repères** : 3 traits fins montrent la progression, et un bouton met en pause les vidéos et la bande défilante. Il ne touche pas à la musique.
- **Lien** : chaque vidéo peut mener à une catégorie ou à un produit choisi par la vendeuse. Si le produit n’est plus en ligne, elle mène à la boutique.
- **Au départ** : les 3 vidéos livrées avec le site s’affichent tant que la vendeuse n’en a pas mis. Dès la première, seules les siennes se voient.

Le logo, la phrase et le bouton « Voir la collection » restent en place pendant que les vidéos changent.

**Le fond** s’inspire de [Maison Fade](https://maisonfade.shop/) : la vidéo zoome très lentement sous un voile, avec le texte centré. Ici, le voile va du rose au blanc et laisse les visages dégagés. La section des promos reprend l’idée, avec une vidéo sous un voile rose vif.

**Le titre** s’écrit lettre par lettre et alterne deux phrases : « Gnagnista Collection », puis « Entrez, on vous habille ». Le bouton pause l’arrête aussi, et le titre s’affiche en entier si la visiteuse a réduit les animations.

### La navigation sur téléphone

Le téléphone est la version principale du site. Une barre reste fixée en bas, sous le pouce : Accueil, Boutique, Promos, WhatsApp et Panier avec son compteur. Le logo est centré en haut. Le bouton Musique est à sa gauche, sur toutes les pages de la boutique ; la carte « Un peu de musique ? » s’ouvre sous lui et s’y range.

Sur ordinateur, le menu est en haut et un bouton WhatsApp flottant est là dès l’arrivée sur l’accueil. Sur les autres pages, il apparaît au défilement. Aucun bouton flottant ne cache un prix, un texte ou un bouton.

### Les autres pages

| Page | Adresse | Ce qu’on y fait |
| --- | --- | --- |
| Catalogue | `/boutique` | Chercher par nom ; filtrer par catégorie, taille, couleur et prix ; trier par nouveauté ou prix. Les promos sortent en premier par défaut. |
| Promos | `/promos` | Voir uniquement les articles en promo, avec l’ancien prix barré et le pourcentage, puis les vidéos de ces articles. |
| Fiche produit | `/produit/:slug` | Faire défiler les photos, zoomer, choisir taille et couleur, ajouter au panier, voir 4 articles proches. |
| Panier | tiroir latéral | Changer une quantité, retirer un article, voir le total et commander. |
| À propos | `/a-propos` | Lire l’histoire de la marque, la livraison et les échanges. |
| Introuvable | `/404` | Revenir à la boutique. |

### Règles d’usage

- Le panier reste accessible partout, avec le nombre d’articles visible.
- Une taille épuisée s’affiche barrée et ne peut pas être choisie.
- Les filtres s’inscrivent dans l’adresse : une sélection se partage par un simple lien.
- Le bouton « Ajouter au panier » reste fixé en bas de l’écran sur mobile.
- Chaque écran a un état de chargement, un état vide et un état d’erreur rédigés en français simple.
- Panier vide, aucun résultat et page introuvable : un petit dessin au ruban ou à la couronne, joué une fois, une phrase courte et un bouton pour continuer.

### Quand il reste peu de pièces

Le site affiche « Plus que 2 » quand le stock réel d’une taille descend à 2, et « Dernière pièce » à 1. Le message suit la taille choisie : une robe peut avoir 5 pièces en M et 1 seule en S.

Le chiffre vient toujours du vrai stock. Une fausse rareté se remarque vite et abîme la confiance dans la marque. La vendeuse peut changer le seuil de 2 dans ses réglages.

### Réseaux sociaux

Le pied de page et la page À propos mènent aux comptes de la marque. La vendeuse peut les changer dans l’admin.

- **TikTok** : [@missgrandbal2025](https://www.tiktok.com/@missgrandbal2025)
- **Snapchat** : [@gnagnistadiou22](https://www.snapchat.com/@gnagnistadiou22)

Dans l’autre sens, chaque réseau reçoit son propre lien vers la boutique, par exemple `https://<domaine>/?src=tiktok`. La vendeuse sait ainsi d’où viennent ses visites.

### À propos de la marque

La marque est portée par Gnagna Diouf, élue Miss Grand Bal 2025. Ce titre est mis en avant : une couronne, reprise du logo, se pose sur sa photo, et une section entière l’annonce sur la page À propos.

- **Formation** : licence en informatique de gestion, UCAO Saint-Michel
- **Activité** : mannequin dans les salons les plus populaires du Sénégal
- **Ville** : Thiaroye
- **Livraison** : en moins de 24 h, à un prix qui dépend de l’endroit
- **Retrait** : la cliente peut venir sur place

L’accueil résume cette présentation et la page À propos la détaille. La vendeuse remplit chaque élément elle-même dans l’admin.

**La couverture.** La page À propos s’ouvre comme un magazine : la photo de Gnagna en plein écran, avec son nom en très grand qui passe derrière sa tête. L’effet utilise deux images superposées : la photo entière, puis sa silhouette découpée au-dessus du nom. La photo elle-même n’est pas retouchée. Si la vendeuse change de photo sans silhouette, la page utilise le portrait en arche.

**Son texte.**

> La mode est ma passion. Elle m’a menée sur les podiums des salons les plus populaires du Sénégal, où je défile comme mannequin. En 2025, elle m’a offert une couronne : j’ai été élue Miss Grand Bal.
>
> Derrière la couronne, il y a aussi une diplômée, avec une licence en informatique de gestion de l’UCAO Saint-Michel. Gnagnista Collection réunit tout cela : des tenues qui ont de l’allure, une commande simple, et moi au bout du message pour vous répondre.

| Information | Exemple | Affichage |
| --- | --- | --- |
| Photo et prénom | Portrait vertical | Accueil et page À propos |
| Histoire | Quelques phrases, avec ses mots | Accueil et page À propos |
| Année de début | « Décembre 2026, tout juste lancée » : la durée se calcule seule | Accueil et page À propos |
| Ville | Dakar | Accueil et page À propos |
| Zones et délai de livraison | Dakar et banlieue, 24 à 48 h | Accueil et page À propos |
| Prix de la livraison | Selon le quartier | Page À propos |
| Échanges et retours | Sous 3 jours, article non porté | Page À propos |
| Horaires de réponse | Tous les jours, de 9 h à 21 h | Page À propos |
| Titre, activité, diplôme | Miss Grand Bal 2025 | Titre sur l’accueil, tout sur la page À propos |
| Retrait sur place | Oui, à Thiaroye | Accueil, page À propos et commande |

Les zones, les échanges et les horaires sont des exemples, à confirmer avec elle. Sur le site, une ligne vide reste cachée. L’admin indique ce qui manque et le pourcentage complété.

### Témoignages

La section « Elles en parlent » fait défiler les avis de vraies clientes, un toutes les 3 secondes. Elle se met en pause quand on la touche, et reste cachée tant qu’aucun avis n’est publié.

1. Après la livraison, la vendeuse demande un avis à la cliente sur WhatsApp, avec un message déjà écrit.
2. Elle recopie le message dans l’admin, avec le nom de la cliente, sans photo.
3. Elle coche « La cliente est d’accord », puis publie.

Pour aller vite, le message propose de répondre par 1 (très satisfaite), 2 (satisfaite) ou 3 (pas satisfaite), avec une phrase facultative. Les premières clientes à contacter sont Fatou Ndoye, Madeleine et Ndeye Fatou Laye Ndiang.

### Pied de page

Il contient le logo, les pages, les icônes WhatsApp, TikTok et Snapchat, puis la signature : « Fait avec cœur par [Fallou Mbacké Ndiaye](https://falloumn.netlify.app) ».

## Direction artistique

Le site doit évoquer une boutique de mode féminine, chaleureuse et soignée. Les vêtements portent la couleur ; l’interface reste calme autour d’eux.

La [maquette de l’accueil](https://claude.ai/artifact/DEKvGPDLKW3Kw6uoQ9k9cc) est la référence visuelle : couleurs, mouvements, panier et toasts.

**La signature : le ruban.** Le ruban rose qui traverse les lettres du logo se dessine pendant le défilement de l’accueil et relie les sections. Il finit en nœud sur le message de commande. C’est l’élément qu’on doit retenir du site.

### Couleurs

Ces couleurs viennent du logo : du noir, du blanc et des roses.

| Nom | Code | Usage |
| --- | --- | --- |
| Rose vif | `#D81159` | Boutons, prix en promo, section des promos |
| Rose ruban | `#F5508F` | Le ruban, les soulignements, les toasts |
| Rose tendre | `#FBC4D6` | Le rideau, la première bande de transition |
| Voile | `#FDEEF3` | Fonds de section, pied de page |
| Noir | `#000000` | Textes, section des catégories |
| Blanc | `#FFFFFF` | Fond des pages |

### Typographie et formes

- **Titres** : Gloock, en grande taille, jamais tout en majuscules.
- **Textes et prix** : Figtree, 16 px minimum sur mobile.
- **Photos produit** : format 3:4 pour montrer les ensembles longs, même cadrage et fond clair, pour une grille régulière.
- **Angles** : photos à angles droits comme dans un magazine, boutons arrondis.
- **Grille** : 2 colonnes sur mobile, 3 sur tablette, 4 sur ordinateur.

### À éviter

- Le rose partout, les paillettes et les dégradés violets
- Les icônes et emojis décoratifs dans l’interface
- Les photos de banque d’images : uniquement les vraies pièces de la marque

## Transitions et animations

On garde deux des sept transitions : le rideau avec le logo et la pile de couleurs. En utiliser plus donnerait un site démonstratif et ralentirait l’achat.

| Transition | Décision | Où |
| --- | --- | --- |
| 7. Rideau avec le logo | Gardée | Première arrivée sur le site, une fois par visite |
| 5. Pile de couleurs | Gardée | Passage entre Accueil, Boutique, Promos et À propos |
| 2. Tracé qui remplit l’écran | Adaptée | Devient le ruban de l’accueil, sans couvrir l’écran |
| 1. Page qui monte, textes en chorégraphie | Adaptée | L’arrivée décalée des textes et images sert dans les sections |
| 3. Zoom de fenêtre | Écartée | Remplacée par la photo qui s’agrandit (ci-dessous) |
| 4. Fondu avec balayage sombre | Écartée | Trop sombre pour la marque |
| 6. Ouverture oblique | Écartée | Trop proche de la pile de couleurs |

### Comment elles se déroulent

- **Rideau (1,8 s, à chaque chargement de l’accueil)** : un rideau rose plissé couvre l’écran. Les feuilles du logo poussent, la silhouette entre en marchant, la couronne se pose, puis le rideau monte et dévoile la première vidéo.
- **Pile (600 ms)** : la page quittée descend, rétrécit à 94 % et s’efface. En même temps, la nouvelle monte par le bas, précédée d’une bande rose tendre puis rose ruban.
- **Du catalogue à la fiche (400 ms)** : la photo touchée s’agrandit jusqu’à sa place dans la fiche. Au retour, elle reprend sa place dans la grille.

### Petites animations

- Ajout au panier : la photo file vers l’icône du panier au premier ajout, puis la coche et le toast suffisent.
- Survol d’un produit sur ordinateur : la deuxième photo apparaît.
- Total du panier : les chiffres défilent jusqu’au nouveau montant.
- Filtres : les produits se réorganisent en glissant au lieu de disparaître.
- Tailles et filtres : le bouton s’enfonce sous le doigt, puis revient avec un petit rebond.
- Chargement : un reflet de satin passe sur la place des photos.
- Ventes, dans l’admin : le total défile comme celui du panier.

**Sur téléphone et tablette**, il n’y a pas de survol. La deuxième photo se dévoile donc toute seule quand un article est à l’écran, un article à la fois, toutes les 2 secondes environ.

### Les détails premium

- **Ruban défilant** : un ruban de satin ondule entre l’ouverture et les promos. Le texte glisse dessus : livraison, retrait sur place, commande sur WhatsApp.
- **Rideaux de cabine** : dans les nouveautés, chaque photo se découvre derrière un petit rideau rose qui se lève, une seule fois.
- **Profondeur** : le portrait et la photo du duo bougent légèrement moins vite que la page.
- **Étoiles** : celles du logo scintillent autour de « Miss Grand Bal 2025 », sans jamais passer sur le texte.
- **Couronne** : elle tombe et se pose avec un petit rebond.

Ces mouvements s’arrêtent hors de l’écran, pour économiser la batterie. Ils disparaissent si la visiteuse a réduit les animations.

### Les règles du mouvement

Chaque animation doit dire quelque chose : l’action a marché, un élément a changé, ou voici où regarder.

| Règle | Dans le site |
| --- | --- |
| Faire sentir que l’action a marché | Le bouton « Ajouter » devient une coche et le compteur du panier saute. Dans l’admin, le produit publié glisse à sa place dans la liste. |
| Transformer au lieu de remplacer | Une icône devient une autre avec un léger flou de 200 ms : menu en croix, panier en coche. |
| Résister en bout de course | Les carrousels, la galerie et le panier s’étirent un peu puis reviennent. En bas de page, on garde le rebond naturel du téléphone et on l’ajoute sur ordinateur. |
| Faire glisser les entrées | Textes, photos et messages arrivent en glissant depuis leur bord, jamais par un simple fondu. |
| Une seule chose à la fois | Quand le panier ou un choix de taille s’ouvre, le reste s’assombrit. Un seul bouton principal par écran. |
| Bouger moins ce qui sert souvent | La photo file vers le panier au premier ajout ; ensuite, la coche et le toast suffisent. Les boutons − et + ne sont presque pas animés. |
| Boutons gros et proches | Le bouton principal fait au moins 52 px de haut et reste sous le pouce. |
| Le moins de champs possible | Deux champs seulement avant WhatsApp : prénom et quartier, obligatoires et déjà remplis à la commande suivante. |
| Réagir tout de suite | Chaque toucher se voit en moins de 100 ms ; le résultat arrive en moins d’une seconde. |

### Les toasts

Un toast est un petit message qui glisse à l’écran pour confirmer une action, puis repart seul. Il a le style de la marque : fond blanc, ruban rose qui se dessine sur le bord pendant sa durée.

| Moment | Message | Bouton |
| --- | --- | --- |
| Ajout au panier | Photo de l’article, « Robe Awa, taille M, est dans votre panier », nouveau total | Voir le panier |
| Même article ajouté encore | Le toast ouvert se met à jour : « Quantité : 2 » | Voir le panier |
| Dernière pièce ajoutée | « Vous avez pris la dernière en taille M » | Voir le panier |
| Article retiré du panier | « Robe Awa retirée » | Annuler |
| Lien d’un produit copié | « Lien copié » | Aucun |
| Connexion perdue | « Pas de connexion. Votre panier est conservé. » | Réessayer |
| Admin : produit publié | Photo, « Robe Awa est en ligne » | Voir dans la boutique |
| Admin : pièce vendue | « Stock : 4 vers 3 » | Annuler |

- **Place** : en haut sur téléphone, pour ne pas cacher le bouton d’achat ; en bas à gauche sur ordinateur.
- **Durée** : 4 secondes, 6 s’il y a « Annuler ». Une erreur reste jusqu’à ce qu’on la ferme.
- **Un seul à la fois** : un nouveau toast remplace le précédent en glissant.
- **Geste** : on le chasse du doigt.
- **Champ oublié** : le message s’affiche sous le champ, pas dans un toast.
- **Lecteurs d’écran** : chaque toast est annoncé sans interrompre la navigation.

### Limites à respecter

- Une animation ne bloque jamais un clic, et le bouton Retour répond tout de suite.
- On anime seulement la position, l’échelle et l’opacité, pour rester fluide sur un téléphone d’entrée de gamme. Le flou est réservé aux petites icônes.
- Si la visiteuse a réduit les animations sur son appareil, tout passe en fondu de 150 ms.
- La page suivante se charge pendant la transition, jamais après.
- L’espace admin n’a aucune transition de page.

## Commande WhatsApp

Le site enregistre la commande avant d’ouvrir WhatsApp. La cliente peut en effet modifier le message avant l’envoi : la référence permet à la vendeuse de retrouver le vrai total dans l’admin.

### Déroulé

1. La cliente touche « Commander sur WhatsApp ». Elle choisit la livraison ou le retrait sur place, puis indique son prénom et son téléphone. Le numéro est du Sénégal (+221) par défaut ; pour un autre pays, elle commence par + et l’indicatif. Le quartier est demandé seulement pour une livraison. Tout champ affiché est obligatoire : s’il en manque un, il est signalé et WhatsApp ne s’ouvre pas. Son appareil les retient pour la prochaine commande.
2. Le serveur relit les prix, les promos et le stock dans la base, puis calcule le total.
3. Si un prix ou un stock a changé, le panier l’affiche et demande une nouvelle validation.
4. Le serveur crée la commande et renvoie sa référence avec le lien WhatsApp.
5. WhatsApp s’ouvre dans le même onglet avec le message prêt. La cliente appuie sur Envoyer.
6. Le site ne peut pas savoir si le message est parti. Quand elle revient, il demande « Avez-vous envoyé votre message ? » : « Envoyer le message », l’action principale, qui rouvre la même commande, ou « Oui, c’est envoyé ». La question revient pendant une semaine, tant qu’elle n’a pas répondu.
   Après « Oui, c’est envoyé », et jamais avant : le ruban se noue, la couronne se pose en moins de 1,5 seconde, puis « Merci » avec son prénom, la référence et la suite en trois étapes. Pour un retrait, la troisième dit où venir.
7. Dans l’admin, la commande porte « Envoi non confirmé » jusqu’à sa réponse. « Écrire à la cliente » ouvre WhatsApp avec un message prêt et la référence, aussi pour un paiement attendu.

Le lien suit le [format officiel de WhatsApp](https://faq.whatsapp.com/5913398998672934/) : `https://wa.me/<numéro>?text=<message encodé>`, avec le numéro au format international, sans « + » ni espace. L’ouverture dans le même onglet évite le blocage des fenêtres surgissantes sur iPhone.

Les commandes arrivent au +221 78 365 59 83, soit `https://wa.me/221783655983`. La vendeuse peut changer ce numéro dans l’admin.

### Message envoyé (exemple)

```
Bonjour Gnagnista Collection, je souhaite commander :

*Commande GNA-0042*

1. Robe Awa, taille M, bordeaux
   1 x 15 000 = 15 000 FCFA
   https://<domaine>/produit/robe-awa

2. Ensemble Sira, taille S, blanc (promo)
   2 x 12 000 = 24 000 FCFA
   https://<domaine>/produit/ensemble-sira

*Total : 39 000 FCFA* (hors livraison)

Prénom : Fatou
Téléphone : +221 77 123 45 67
Livraison à : Mermoz
```

### Statuts

| Statut | Signification | Effet sur le stock |
| --- | --- | --- |
| Nouvelle | WhatsApp a été ouvert ; le message a peut-être été envoyé | Aucun |
| Paiement attendu | La cliente a choisi Wave ou Orange Money, sans dire encore qu’elle a payé. Rangée à part dans l’admin, annulée seule après 24 heures | Aucun |
| À vérifier | La cliente dit avoir payé ; la vendeuse contrôle son app | Articles réservés |
| Confirmée | La vendeuse et la cliente se sont mises d’accord | Diminue |
| Livrée | La cliente a reçu ses articles | Aucun |
| Annulée | La vente ne se fait pas | Revient si la commande était confirmée ou à vérifier |

Sans paiement, le stock ne bouge qu’à la confirmation : sinon, chaque panier abandonné bloquerait des articles.

## Paiement Wave et Orange Money

La cliente paie le montant exact dans son app, puis envoie la capture sur WhatsApp. Le site ne touche jamais l’argent : il va directement sur le compte de la vendeuse.

### Déroulé

1. Après ses infos, la cliente choisit : payer avec Wave, payer avec Orange Money, ou commander sur WhatsApp et régler plus tard.
2. Pour un paiement, le serveur revérifie les prix et le stock, puis ouvre l’app avec le montant des articles. La livraison se règle à part.
3. Au retour sur le site, un panneau la guide : payer, faire une capture, l’envoyer. Il réapparaît même si la page s’est rechargée.
4. « J’ai payé, envoyer ma capture » réserve les articles et ouvre WhatsApp avec le message prêt. La cliente ajoute elle-même l’image : un lien WhatsApp ne peut pas joindre de photo.
5. La vendeuse vérifie que l’argent est arrivé dans son app, puis touche « Argent reçu ».

Une capture d’écran se falsifie facilement. L’admin rappelle donc de vérifier l’app avant de confirmer, et jamais la capture seule.

### Ce qu’il faut pour ouvrir l’app

| Moyen | Montant exact | Ce qu’il faut | En attendant |
| --- | --- | --- | --- |
| Wave | Oui : le site ajoute `?amount=15000` au lien marchand | Un compte Wave Business et son lien `https://pay.wave.com/m/…` | La cliente copie le numéro et le montant |
| Orange Money | Oui, avec un lien créé pour chaque commande par le [service marchand de Sonatel](https://beta.developer.orange-sonatel.com/offers/paiement-qr-code) | Un code marchand et des accès au portail développeur ; le serveur demande le lien | La cliente copie le numéro et le montant |

Le format du lien Wave est à tester avec un petit montant réel avant la mise en ligne. Les frais marchands sont à confirmer auprès de Wave et d’Orange.

### Règles

- Le lien Wave accepté dans l’admin commence toujours par `https://pay.wave.com`.
- Le panneau demande de vérifier le nom du bénéficiaire avant de valider.
- Sans confirmation sous 24 heures, la vendeuse reçoit une alerte et peut libérer les articles.
- Changer le numéro ou un lien de paiement demande à nouveau le mot de passe de l’admin.

## Espace admin

La vendeuse doit pouvoir publier un vêtement depuis son téléphone en moins de 2 minutes. L’admin est donc conçu d’abord pour mobile, sur l’adresse `/admin`. Une icône de compte, en haut à droite de la boutique, y mène directement.

L’espace vendeuse existe dans [la maquette](https://claude.ai/artifact/DEKvGPDLKW3Kw6uoQ9k9cc), par l’icône de compte en haut à droite. Ses écrans servent de référence pour le code.

| Écran | Ce que la vendeuse y fait |
| --- | --- |
| Connexion | Se connecter avec son e-mail et son mot de passe. Aucune inscription publique. La page dit aux clientes qu’elles n’ont pas besoin de compte. |
| Tableau de bord | Voir le total vendu aujourd’hui, les nouvelles commandes, les stocks à 2 pièces ou moins et les promos actives. |
| Produits | Ajouter, modifier, dupliquer, publier, masquer ou supprimer. Un produit supprimé reste 30 jours dans une corbeille. |
| Promos | Mettre un ou plusieurs produits en promo, avec un dernier jour obligatoire. |
| Commandes | Retrouver une commande par sa référence ou le prénom, voir le quartier, changer son statut. Une fois la commande livrée ou annulée, effacer pour toujours les informations de la cliente : prénom, téléphone, quartier et lien avec sa visite. |
| Ventes | Aujourd’hui, 7 jours, ce mois ou le mois précédent : total en FCFA, nombre de commandes et de pièces, articles les plus vendus, part de Wave, d’Orange Money et du reste. Seules les commandes confirmées ou livrées comptent, à la date de confirmation, sans la livraison. Les ventes hors du site sont montrées à part dans le total. |
| Catégories | Créer, renommer, ordonner, supprimer, ajouter une image. Si elle contient des produits, la vendeuse choisit où les ranger. |
| Contenu | Changer les vidéos, les duos et les textes de l’accueil, le numéro WhatsApp, les réseaux et la livraison. |
| Visites | Voir le nombre de visiteuses, leur provenance et les produits les plus regardés. |
| Journal | Suivre les actions de chaque visiteuse, dans l’ordre. |
| Vidéos | Ajouter une nouveauté filmée, choisir ses articles, publier, masquer ou supprimer. |
| Témoignages | Ajouter, publier ou masquer l’avis d’une vraie cliente, avec son accord. |
| À propos | Changer sa photo, son histoire, l’année de début, la ville, la livraison, les échanges et les horaires. |

### Fiche d’un produit

- **Obligatoire** : nom, catégorie, prix en FCFA, au moins une photo, au moins une taille avec son stock.
- **Facultatif** : description, couleurs, matière, vidéo courte, mise en avant.
- **Photos** : jusqu’à 8, prises avec l’appareil photo ou choisies dans la galerie. L’ordre se change en les faisant glisser.
- **Brouillon** : la saisie est conservée si la connexion coupe.

### Catégories, tailles et stock

La vendeuse décide de tout ; le site n’impose aucune liste.

- **Catégories** : Robes, Jupes et T-shirts existent au départ. Elle en ajoute une en tapant son nom, même pendant la création d’un produit.
- **Tailles** : elle touche S, M, L ou XL, ou écrit la sienne (38, taille unique…).
- **Stock** : un compteur avec les boutons − et + pour chaque taille, et par couleur s’il y en a plusieurs.
- **Filtres de la boutique** : une nouvelle catégorie apparaît dès qu’elle est créée, avec la mention « Bientôt » tant qu’elle est vide. Les tailles affichées sont celles des produits en ligne.
- **Vente hors du site** : un bouton « Vendu » retire une pièce du stock en deux touches, et note la vente au prix du moment. « Annuler » efface la vente et rend la pièce.
- **Corriger le stock** : un bouton à part, pour un arrivage, une pièce abîmée ou une erreur de compte. Il ne note aucune vente.

### Une interface épurée

L’admin s’utilise d’une main sur téléphone, sans formation. Sur tablette, la liste des produits passe sur deux colonnes et les boutons grandissent.

1. **Photos** : prendre ou choisir les photos.
2. **Infos** : nom, prix, catégorie, promo éventuelle.
3. **Tailles** : choisir les tailles, régler le stock, puis publier.

- Quatre onglets en bas de l’écran : Accueil, Produits, Commandes, Menu.
- Un grand bouton « Ajouter un produit », toujours visible.
- Une seule question importante par écran, avec des mots de tous les jours.
- Un aperçu du produit tel que la cliente le verra, avant la publication.
- Un message « Annuler » pendant quelques secondes après chaque action.

### Notifications dans l’admin

Les alertes apparaissent uniquement dans l’admin, sous une cloche avec le nombre de nouveautés. Le site n’envoie ni e-mail ni SMS.

| Événement | Ce que la vendeuse voit | En touchant l’alerte |
| --- | --- | --- |
| Nouvelle commande | Référence, nombre d’articles, total | Ouvre la commande |
| Stock bas | « Plus que 2 : Robe Awa, taille M » | Ouvre le stock du produit |
| Taille épuisée | « Épuisé : Robe Awa, taille S » | Ouvre le stock du produit |
| Promo bientôt finie | La veille de la date de fin | Ouvre la promo pour la prolonger |
| Vidéos très regardées | « Vos vidéos sont très regardées ce mois-ci. Prévenez Fallou. » | Ouvre les vidéos |

- Quand l’admin est ouvert, une nouvelle alerte glisse depuis le haut en 30 secondes au plus.
- Quand il est fermé, c’est le message WhatsApp de la cliente qui prévient la vendeuse ; l’alerte l’attend à sa prochaine visite.
- Une alerte lue perd son point de couleur. Un bouton permet de tout marquer comme lu.

### Visites

La vendeuse voit combien de personnes viennent et à quel moment elles s’arrêtent.

- **Visiteuses** : aujourd’hui, sur 7 jours et sur 30 jours, avec l’écart par rapport à la période précédente.
- **Parcours** : combien ont vu un produit, ajouté au panier, puis ouvert WhatsApp.
- **Provenance** : TikTok, Snapchat, WhatsApp, Google ou accès direct.
- **Produits** : les plus vus, les plus ajoutés au panier et les plus commandés.

Le nombre du jour s’affiche aussi sur l’accueil de l’admin. Les robots et les visites de la vendeuse connectée ne sont pas comptés.

### Journal des visites

Chaque visiteuse a une fiche avec ses actions dans l’ordre. Elle reste anonyme, sous un numéro, jusqu’à ce qu’elle commande.

| Heure | Visiteuse 128, venue de TikTok, sur téléphone |
| --- | --- |
| 14 h 02 | Arrive sur l’accueil |
| 14 h 03 | Cherche « robe » |
| 14 h 04 | Regarde Robe Awa |
| 14 h 05 | Ajoute Robe Awa, taille M, au panier |
| 14 h 07 | Ouvre WhatsApp avec la commande GNA-0042 |

- **Actions notées** : page ouverte, recherche, filtre, produit vu, ajout ou retrait du panier, « Me prévenir », ouverture de WhatsApp.
- **Filtres** : par jour, par provenance, et « panier rempli sans commande ».
- **Après une commande** : le journal renvoie à la commande, où figurent le prénom et le quartier.
- **Conservation** : le détail s’efface après 30 jours ; seuls les totaux restent.
- **Limite** : on compte des appareils. Une personne qui vient par TikTok puis par son navigateur peut compter deux fois.

### Règles des promos

- Le prix promo est toujours inférieur au prix normal ; le site calcule le pourcentage.
- Le dernier jour de la promo est obligatoire : « 3 jours », « 7 jours », « Fin du mois » ou une autre date, aujourd’hui ou plus tard. Il compte jusqu’à 23 h 59, heure de Dakar.
- Une promo dont la date est passée s’arrête seule. L’article reste en ligne à son prix normal, et quitte les promos. Une cliente qui l’a dans son panier lit le nouveau prix avant de commander.
- Sans prix promo, la date s’efface.
- Les produits en promo remontent sur l’accueil et en tête du catalogue.
- Un produit supprimé va 30 jours à la corbeille, puis s’efface. Les commandes gardent son nom, sa taille et son prix.

## Technique

Le site tourne en un seul service Node.js, qui sert à la fois l’API et l’application React. Ce choix simplifie la connexion admin et permet l’aperçu photo quand un produit est partagé sur WhatsApp : le serveur ajoute le nom, le prix et la photo dans la page avant de l’envoyer.

### Outils

| Partie | Choix |
| --- | --- |
| Boutique et admin | React, TypeScript, Vite, Tailwind CSS, React Router |
| Animations | Motion (ex-Framer Motion), sans autre bibliothèque |
| Données côté client | TanStack Query ; Zustand pour le panier |
| Serveur | Node.js, Express, TypeScript, Zod pour valider les données |
| Base de données | PostgreSQL avec Prisma |
| Photos et vidéos | Cloudinary, envoi direct depuis l’admin avec signature du serveur |
| Tests | Vitest pour les calculs, Playwright pour les parcours |

### Organisation du dépôt

```
gnagnista/
  apps/web/          boutique (src/shop) et admin (src/admin)
  apps/api/          routes, services, Prisma
  packages/shared/   schémas Zod, types, calcul des prix, message WhatsApp
  docs/              ce cahier des charges, contrat d'API
  CLAUDE.md          règles communes
```

Le calcul des prix et le message WhatsApp n’existent qu’à un seul endroit, dans `packages/shared`.

### Tables

| Table | Champs principaux |
| --- | --- |
| `admin_users` | email, mot de passe haché, dernière connexion |
| `categories` | nom, slug, image, ordre, visible, guide des tailles |
| `products` | nom, slug, description, matière, catégorie, prix, prix promo, début et fin de promo, statut, mis en avant |
| `product_media` | produit, type (photo ou vidéo), identifiant Cloudinary, texte alternatif, ordre |
| `product_variants` | produit, taille, couleur, code couleur, stock |
| `orders` | référence, prénom, téléphone, livraison ou retrait, quartier, moyen de paiement, statut, total, date |
| `order_items` | commande, variante, nom, taille, couleur, prix unitaire et quantité au moment de l’achat |
| `direct_sales` | vente hors du site : article, taille, couleur et prix au moment de la vente, date |
| `site_settings` | numéro WhatsApp, textes, vidéos et duos de l’accueil, réseaux, lien Wave, accès Orange Money, seuil de stock bas, et À propos : photo, prénom, histoire, année de début, ville, zones, délai et prix de livraison, échanges, horaires |
| `product_links` | produit, produit associé, ordre (« Compléter la tenue ») |
| `notifications` | type, commande ou produit concerné, message, lue, date |
| `visitors` | identifiant aléatoire, numéro affiché, provenance, type d’appareil, première et dernière visite |
| `visitor_events` | visiteuse, action, produit ou commande concerné, détail, date |
| `daily_stats` | jour, provenance, visiteuses, produits vus, ajouts au panier, ouvertures de WhatsApp |
| `testimonials` | nom, message, commande liée, accord de la cliente, publié, ordre |
| `videos` | identifiant Cloudinary, titre, durée, poids, version montrée, publiée, dates |
| `video_products` | vidéo, produit, ordre |
| `video_views` | vidéo, jour, nombre de vues, sans rien sur la personne |
| `site_alerts` | alerte qui ne concerne ni commande ni produit |

Les prix sont des nombres entiers en FCFA. `order_items` recopie le nom et le prix : une commande passée ne change pas quand un produit est modifié.

### Routes de l’API

| Route | Rôle |
| --- | --- |
| `GET /api/products` | Liste avec recherche, filtres, tri et pagination |
| `GET /api/products/:slug` | Détail et produits proches |
| `GET /api/categories`, `GET /api/settings` | Catégories et contenu du site |
| `POST /api/orders` | Vérifie le panier, crée la commande, renvoie la référence et le lien WhatsApp |
| `POST /api/admin/login`, `POST /api/admin/logout` | Connexion et déconnexion |
| `/api/admin/products`, `/categories`, `/orders`, `/settings` | Gestion, réservée à l’admin connecté |
| `POST /api/admin/uploads/sign` | Autorise un envoi vers Cloudinary |
| `GET /api/admin/notifications`, `POST /api/admin/notifications/read` | Liste des alertes et marquage comme lues |
| `POST /api/events` | Reçoit les actions de visite par petits groupes, sans ralentir la page |
| `GET /api/admin/stats`, `GET /api/admin/visitors` | Chiffres de visite et journal, réservés à l’admin connecté |
| `GET /api/duos` | Les duos de l’accueil encore en vente |
| `GET /api/videos`, `POST /api/videos/:id/vue`, `/api/admin/videos` | Vidéos en ligne, comptage des vues, et leur gestion dans l’admin |
| `GET /api/testimonials`, `/api/admin/testimonials` | Avis publiés pour l’accueil, et leur gestion dans l’admin |

### Hébergement

Prévoir environ 7 $ par mois, plus le nom de domaine. Tarifs consultés le 23 décembre 2026.

| Service | Offre | À savoir |
| --- | --- | --- |
| [Render](https://render.com/pricing.md) | 7 $ par mois | L’offre gratuite [s’endort après 15 minutes](https://render.com/docs/faq) et met environ une minute à repartir : inacceptable pour une boutique. |
| [Neon](https://neon.com/faqs/free-plan-limits-and-quotas) (PostgreSQL) | Gratuite | 1 Go de données. La base se met en veille sans visite ; la première requête est un peu plus lente. |
| [Cloudinary](https://cloudinary.com/documentation/billing_and_plans.md) | Gratuite | 25 crédits sur 30 jours. Un Go de vidéo diffusé coûte un crédit : les 3 vidéos (9 Mo) peuvent être vues en entier environ 2 800 fois, photos non comptées. |

## Qualité

Le site doit rester rapide sur un téléphone Android d’entrée de gamme en 4G : c’est la condition pour que les animations paraissent premium.

### Performance

- L’image principale s’affiche en moins de 2,5 secondes sur mobile.
- Le score Lighthouse mobile atteint 85 en performance et 95 en accessibilité.
- Chaque vidéo d’accueil dure 6 à 8 secondes et pèse 3 Mo au maximum, sans son. Sur téléphone, la suivante se charge pendant la lecture. Une photo s’affiche d’abord et la remplace si la connexion est lente ou en mode économie de données.
- Les photos sont livrées à la bonne taille, en AVIF ou WebP.
- Le code de l’admin n’est jamais téléchargé par les clientes.
- Une fois le site ouvert, changer de page, filtrer ou ajouter au panier prend moins d’une seconde. Au-delà, la forme du contenu s’affiche en attendant.

### Sécurité

- Mot de passe haché avec Argon2 ; session dans un cookie `httpOnly`, `secure`, `sameSite`.
- Cinq essais de connexion par quart d’heure, puis blocage temporaire.
- Limite de créations de commandes par visiteuse, contre les robots.
- Toutes les données reçues sont validées par le serveur ; un prix envoyé par le navigateur est ignoré.
- Les clés restent dans les variables d’environnement, jamais dans le dépôt.
- Une sauvegarde de la base est exportée chaque semaine.

### Données personnelles

Le site garde le prénom, le téléphone et le quartier pour traiter la commande, et les actions de visite pendant 30 jours. Le journal n’enregistre ni adresse IP, ni position, ni texte écrit hors de la recherche. Une phrase en bas de page l’explique, avec un lien pour refuser le suivi. Les obligations auprès de la Commission de protection des données personnelles (CDP) du Sénégal sont à vérifier avant l’ouverture.

### Référencement et accessibilité

- Chaque produit a son titre, sa description et son image de partage.
- Le site fournit un plan (`sitemap.xml`) et les données produit pour Google.
- Tout le parcours d’achat fonctionne au clavier, avec un focus visible.
- Chaque photo a un texte alternatif ; les zones à toucher font au moins 44 px.

## Plan sur 72 h

Les 72 heures sont l’objectif fixé, et elles ne commencent qu’une fois ce cahier validé. Elles tiennent si les photos, les prix et le logo sont prêts avant l’heure 56.

```
0 à 6 h    Socle (une session)
6 à 40 h   A boutique | B serveur | C admin (en parallèle)
40 à 56 h  Assemblage
56 à 72 h  Mise en ligne
```

Le socle se fait avec une seule session : tant que la base et le contrat d’API bougent, travailler en parallèle crée des conflits.

### Règles des sessions parallèles

1. Chaque session a sa branche et son dossier, grâce à `git worktree`.
2. La session A ne touche qu’à `apps/web/src/shop`, la B qu’à `apps/api`, la C qu’à `apps/web/src/admin`.
3. `packages/shared` et la base ne changent qu’avec une petite modification séparée, fusionnée avant de continuer.
4. A et C travaillent d’abord avec de fausses données conformes au contrat, sans attendre B.
5. Chaque étape finit par les tests, une capture mobile et un commit.
6. On fusionne B, puis C, puis A.

Sur un ordinateur à 8 Go de RAM, lancer deux sessions au maximum en local et la troisième dans le cloud.

### Si le temps manque

Reporter dans cet ordre : le ruban animé de l’accueil, l’écran Contenu de l’admin, les produits proches, puis « Compléter la tenue ». Le parcours de commande et la gestion des produits ne se reportent pas.

## Recette

Le site est mis en ligne quand tous ces tests passent sur un vrai téléphone Android et sur un iPhone.

- [ ] Commander 3 articles, dont un en promo : le total du message WhatsApp est exact
- [ ] Changer un prix dans l’admin pendant qu’un panier est ouvert : la cliente est prévenue avant de commander
- [ ] Commander une taille épuisée entre-temps : la commande est refusée avec un message clair
- [ ] Fermer puis rouvrir le navigateur : le panier est toujours là
- [ ] Publier un produit depuis un téléphone en moins de 2 minutes
- [ ] Descendre le stock d’une taille à 2 : « Plus que 2 » s’affiche pour cette taille seulement
- [ ] Créer une catégorie et une taille nouvelles : elles apparaissent dans les filtres dès la publication
- [ ] Laisser une promo expirer : l’ancien prix revient sans intervention
- [ ] Confirmer puis annuler une commande : le stock retrouve sa valeur
- [ ] Partager un produit sur WhatsApp : la photo, le nom et le prix apparaissent
- [ ] Ouvrir `/admin/products` sans être connecté : la page de connexion s’affiche
- [ ] Naviguer vite entre les pages et utiliser Retour : aucune transition ne reste bloquée
- [ ] Activer la réduction des animations : le site reste complet et lisible
- [ ] Faire utiliser le site par 3 clientes sans aide : elles arrivent jusqu’à WhatsApp
- [ ] Passer une commande pendant que l’admin est ouvert : l’alerte arrive en 30 secondes au plus
- [ ] Ajouter 10 articles de suite au panier : l’animation ne gêne pas et ne ralentit rien
- [ ] Commander sans prénom ou sans quartier : le champ manquant est signalé et WhatsApp ne s’ouvre pas
- [ ] Ajouter deux fois le même article : un seul toast, avec la quantité à jour, sans cacher le bouton d’achat
- [ ] Retirer un article puis toucher « Annuler » : il revient avec la même taille et la même quantité
- [ ] Ouvrir la boutique depuis TikTok, puis depuis Snapchat, et commander : WhatsApp s’ouvre bien
- [ ] Faire une visite complète : les actions apparaissent dans le bon ordre dans le journal, avec la bonne provenance
- [ ] Refuser le suivi : plus aucune action n’est enregistrée, et la commande fonctionne toujours
- [ ] Commander avec retrait sur place : le quartier n’est pas demandé et le message l’indique
- [ ] Payer un petit montant réel par Wave, puis par Orange Money : le montant affiché dans l’app est celui du panier et le nom est celui de Gnagna Diouf
- [ ] Quitter le site pour payer puis revenir : le panneau de la capture est toujours là
- [ ] Toucher « Pas reçu » sur un paiement à vérifier : les articles reviennent en stock

## Idées retenues

Les quatre premières idées et les statistiques font partie de la V1. Les catalogues par occasion et l’image pour statut WhatsApp attendent la V2.

| Idée | Ce que ça apporte | Quand |
| --- | --- | --- |
| Guide des tailles | Un tableau de mesures par catégorie, rempli par la vendeuse. Moins d’échanges et de questions. | V1 |
| « Me prévenir » sur une taille épuisée | Ouvre WhatsApp avec le nom de l’article et la taille. La vendeuse sait quoi recommander. | V1 |
| Compte à rebours des promos | S’affiche seulement si la promo a une vraie date de fin. | V1 |
| Compléter la tenue | La vendeuse associe des articles : une jupe avec un t-shirt. Paniers plus gros. | V1 |
| Catalogues par occasion | Regrouper des articles de plusieurs catégories : Tabaski, Korité, mariage, rentrée. | V2 |
| Image pour statut WhatsApp | L’admin crée une image avec la photo, le prix et le lien, prête à publier en statut. | V2 |
| Statistiques simples | Articles les plus vus et les plus commandés. | V1 |

## À confirmer avec la vendeuse

Le logo et les 3 vidéos sont reçus. Ces points peuvent arriver avant la mise en ligne.

- [ ] Le lien Wave Business et le code marchand Orange Money, au nom de Gnagna Diouf
- [ ] L’accord des deux personnes filmées pour apparaître sur le site
- [ ] Au moins 15 produits, avec 3 photos chacun, un prix et un stock
- [ ] Les zones de livraison et les conditions d’échange
- [ ] L’accord de Gnagna sur son texte et celui du photographe pour sa photo
- [ ] Le nom de domaine, et qui paie l’hébergement chaque mois
- [ ] L’ensemble noir et blanc à motif « FF » : vérifier son origine avant de l’afficher, car le motif ressemble à celui de Fendi
- [ ] Trois vrais avis de clientes, avec leur accord pour afficher leur nom
