# Contrat d'API

Toutes les réponses sont en JSON. Les dates sont en ISO 8601, les prix sont des entiers en FCFA.

Une erreur a toujours cette forme, avec un message affichable tel quel :

```json
{ "erreur": { "code": "STOCK_INSUFFISANT", "message": "Il ne reste qu'une pièce en taille M.", "champs": { "prenom": "Écrivez votre prénom." } } }
```

### Erreurs `409`

La demande est bien écrite, mais l'état de la base la refuse. Rien n'est changé. Deux cas ajoutent une donnée **à côté** de `erreur`, jamais dedans :

```ts
{ erreur: { code: "PANIER_CHANGE", message }, panier: PanierCorrige }
{ erreur: { code: "CATEGORIE_PLEINE", message }, nombre: number }     // articles à déplacer

PanierCorrige = {
  lignes: {
    varianteId, slug, nom, taille, couleur, photo: string | null,
    prixUnitaire: number, promo: boolean,
    quantite: number,                  // ramenée au stock disponible
    stock: number,                     // 0 : l'article est parti
  }[],
  total: number,
}
```

Un article qui n'est plus en vente disparaît de `lignes`.

| Code | Quand | En plus |
| --- | --- | --- |
| `PANIER_CHANGE` | `POST /api/orders` : le total ou les articles ont changé | `panier` |
| `STOCK_INSUFFISANT` | `POST /api/orders` : une taille manque | `panier` |
| `STOCK_INSUFFISANT` | Admin : « Vendu » sur un stock à zéro, fiche qui retire plus de pièces qu'il n'en reste, ou commande confirmée sans assez de pièces | |
| `PASSAGE_REFUSE` | Changement de statut absent de `PASSAGES`, ou `capture` et `abandon` sur une commande qui n'attend plus de paiement | |
| `CATEGORIE_PLEINE` | Supprimer sans `vers` une catégorie qui contient des articles | `nombre` |
| `DERNIERE_CATEGORIE` | Supprimer la seule catégorie restante | |
| `VIDEO_ABSENTE` | `POST /api/admin/videos/:id/recue` avant la fin de l'envoi, ou publier une vidéo jamais arrivée | |
| `TROP_DE_VIDEOS` | Publier une 21e vidéo | |

## Boutique

### `GET /api/products`

Paramètres facultatifs : `q`, `categorie`, `taille`, `couleur`, `prixMin`, `prixMax`, `promo=1`, `tri` (`promos` par défaut, `nouveautes`, `prix`, `-prix`), `page`.

```ts
{ produits: ProduitCarte[], total: number, page: number, pages: number }

ProduitCarte = {
  id, nom, slug, categorie: { nom, slug },
  prix, prixActif, pourcentage,        // pourcentage = 0 hors promo
  promoFin: string | null,
  photos: { url, alt }[],              // les 2 premières
  stockTotal: number, seuil: number,   // pour « Plus que 2 » et « Épuisé »
}
```

### `GET /api/products/:slug`

`ProduitCarte`, avec toutes les photos, puis `description`, `matiere`, `variantes: { id, taille, couleur, codeCouleur, stock }[]`, `guideTailles`, `tenue: ProduitCarte[]` (« Compléter la tenue ») et `proches: ProduitCarte[]` (4 au plus).

### `GET /api/categories`

`{ categories: { id, nom, slug, image, nombre }[] }`. `image` est la photo choisie par la vendeuse, ou `null` : jamais celle d'un article. Une catégorie avec `nombre: 0` s'affiche avec « Bientôt », même si elle a une photo.

### `GET /api/settings`

```ts
{
  whatsapp: string,                    // "221783655983"
  reseaux: { tiktok: string | null, snapchat: string | null },
  retrait: { ville: string } | null,   // null : seulement la livraison
  accueil: { videos: { id, affiche, lien: string | null }[], phrases: string[] },
  apropos: {
    photo: string | null, nom, titre, activite, diplome, histoire,
    lancement: string,                 // "2026-12"
    ville, zones, delai, fraisLivraison, retrait, echanges, horaires
  }
}
```

`accueil.videos` n'est jamais vide : sans vidéo de la vendeuse, ce sont les trois du site. Un `lien` vers un article absent de la boutique devient `/boutique`. `GET /api/admin/settings` renvoie la vraie liste, vide si elle n'en a pas mis.

Un champ vide d'`apropos` ne s'affiche pas. Les réglages de paiement ne sortent jamais par cette route.

### `GET /api/duos`

« À porter à deux », sur l'accueil.

```ts
{
  titre: string, phrase: string,       // phrase vide : cachée
  duos: {                              // 2 au plus
    nom: string,                       // « Rouge et marine »
    photo: string | null,              // null : les photos des deux articles, côte à côte
    points: [Point, Point] | null,     // place des boutons « + » ; null : la place de départ
    produits: [ProduitCarte, ProduitCarte],
  }[],
}
Point = { x: number, y: number }       // en pour cent de la photo entière, depuis le coin en haut à gauche
```

Le serveur retire un duo dès qu'un de ses articles n'est plus en ligne ou n'a plus de stock, et le remet tout seul. `duos` vide : la section reste cachée. L'interrupteur éteint donne aussi une liste vide.

### `GET /api/videos`

« Nouveautés en vidéo », sur l'accueil et dans `/promos`.

```ts
{
  videos: {                            // la plus récente d'abord, 20 au plus
    id, titre: string,                 // titre vide : aucun
    affiche: string,                   // une image ; la vidéo ne se charge qu'au toucher
    url: string, largeur: number, hauteur: number,
    sonore: boolean,                   // faux : vidéo muette, pas de bouton du son
    articles: ProduitCarte[],          // 0 à 3, seulement ceux en ligne
  }[],
  economie: boolean,                   // vrai : 90 % de l'offre Cloudinary sont pris, aucune vidéo ne se charge
}
```

Une vidéo n'a jamais de prix : le prix, la promo et le dernier jour sont ceux de chaque article. Une vidéo encore en préparation, masquée ou supprimée n'est pas dans la liste. Le lien à partager est `/video/:id`.

### `POST /api/videos/:id/vue`

La vidéo vient de commencer. Sans corps, répond `204`. Garde un nombre par vidéo et par jour, rien sur la personne. N'est pas appelé si la visiteuse a refusé le suivi.

### `GET /api/version`

`{ version: number }`. Le numéro de ce que montre la boutique. Il change après chaque écriture qui peut se voir (article, stock, promo, catégorie, réglage, avis, commande confirmée ou payée), à la fin ou au début d'une promo, et au redémarrage du serveur. Gardé en mémoire : la demande ne touche pas à la base, n'est pas écrite dans le journal, et ne se garde dans aucun cache (`no-store`).

Chaque `GET` de la boutique répond aussi avec l'en-tête `X-Version`, le numéro pris juste avant la lecture. Une page ouverte et visible demande `/api/version` toutes les 15 secondes, à chaque changement de page et au retour sur l'onglet. Elle ne relit ses données que si le numéro a changé.

### `GET /api/testimonials`

`{ avis: { id, nom, message }[] }`, publiés seulement.

### `POST /api/orders`

Corps : `NouvelleCommandeSchema` de `packages/shared`. `telephone` est obligatoire, écrit comme la cliente veut (`"77 123 45 67"`, `"+33 6 12 34 56 78"`) ; le serveur le garde au format international, `"+221771234567"`.

Le serveur relit prix et stock. Si `totalVu` diffère du vrai total, ou si une taille manque, il répond `409` avec le code `PANIER_CHANGE` ou `STOCK_INSUFFISANT` et `panier`, la version corrigée à afficher. Aucune commande n'est créée.

Réponse `201` :

```ts
{
  reference: "GNA-0042", jeton: string, total: 39000,
  whatsappUrl: string | null,          // rempli si paiement = null
  paiement: OptionPaiement | null      // de packages/shared
}
```

- `paiement: null` dans le corps : statut `NOUVELLE`, stock inchangé.
- `WAVE` ou `ORANGE_MONEY` : statut `PAIEMENT_ATTENDU`, stock inchangé.

### `GET /api/orders/:reference` (en-tête `X-Jeton`)

Pour rouvrir le panneau de paiement après un retour sur le site : `{ reference, statut, total, paiement }`. Répond `404` si le jeton est faux, comme si la commande n'existait pas.

### `POST /api/orders/:reference/capture` (en-tête `X-Jeton`)

La cliente touche « J'ai payé ». Le stock est réservé, le statut passe à `A_VERIFIER`. Réponse : `{ whatsappUrl }`. Un deuxième appel renvoie le même lien sans rien réserver de plus.

Si une taille vient de partir, la commande passe quand même à `A_VERIFIER` : la cliente a déjà payé. L'alerte dit alors à la vendeuse quel article manque.

### `POST /api/orders/:reference/envoye` (en-tête `X-Jeton`)

« Oui, c'est envoyé » : la cliente dit que son message WhatsApp est parti. Répond `204`. La première réponse compte. `409 PASSAGE_REFUSE` tant que la commande attend son paiement.

### `POST /api/orders/:reference/abandon` (en-tête `X-Jeton`)

« Changer de moyen de paiement ». Annule une commande en `PAIEMENT_ATTENDU`.

### `POST /api/events`

`{ visiteuse: string, provenance?: string, evenements: { action, produitId?, detail?, date }[] }`, 50 au plus. Répond `204`. N'est pas appelé si la visiteuse a refusé le suivi.

## Admin

Session obligatoire, sinon `401`.

| Route | Rôle |
| --- | --- |
| `POST /api/admin/login`, `POST /api/admin/logout`, `GET /api/admin/moi` | Connexion |
| `GET`, `POST /api/admin/products` | Liste (tous statuts), création |
| `GET`, `PATCH /api/admin/products/:id` | Détail, modification, `statut` |
| `DELETE /api/admin/products/:id` | Met à la corbeille : statut `ARCHIVE` et `archiveLe`. Invisible dans la boutique tout de suite |
| `POST /api/admin/products/:id/restaurer` | `{ statut?: "EN_LIGNE" }`. Revient `MASQUE` par défaut ; « Annuler » renvoie l'ancien statut |
| `POST /api/admin/products/:id/dupliquer` | Copie en brouillon, stocks à zéro |
| `GET /api/admin/ventes?periode=jour, semaine, mois ou mois-precedent` | Total, moyens de paiement, articles les plus vendus et ventes hors du site. Seules les commandes confirmées ou livrées comptent, à la date de confirmation, sans la livraison |
| `POST /api/admin/variants/:id/vendu` | Bouton « Vendu » : retire une pièce et note une vente hors du site, au prix du moment. `409 STOCK_INSUFFISANT` à zéro |
| `DELETE /api/admin/ventes/:id` | « Annuler » : efface cette vente et rend la pièce. `404` si c'est déjà fait. Corriger le stock passe par `PATCH products/:id`, avec un écart par taille, et ne note aucune vente |
| `POST /api/admin/promos` | `{ produits: string[], prixPromo ou pourcentage, fin }`. `fin` est obligatoire |
| `GET`, `POST /api/admin/categories`, `PATCH`, `DELETE …/:id`, `POST …/ordre` | Renommer garde l'ancien `slug`, pour ne casser aucun lien. `DELETE` accepte `?vers=:id` : les produits y sont déplacés dans la même transaction. Sans `vers`, une catégorie pleine répond `409` avec `nombre`. La dernière catégorie ne se supprime pas |
| `GET /api/admin/orders?statut=&q=` | Recherche par référence ou prénom. `PAIEMENT_ATTENDU` n'apparaît que si on le demande |
| `GET /api/admin/orders/:id`, `POST …/:id/statut` | Passages permis : `PASSAGES` de `packages/shared` |
| `POST /api/admin/orders/:id/effacer-cliente` | Efface pour toujours prénom, téléphone, quartier et lien avec la visite. `409 PASSAGE_REFUSE` tant que la commande n'est ni livrée ni annulée. Une commande effacée ne change plus de statut |
| `GET`, `PATCH /api/admin/settings` | Changer `numeroWhatsapp`, `numeroPaiement`, `beneficiaire` ou `lienWave` exige aussi `motDePasse` |
| `GET`, `POST`, `PATCH`, `DELETE /api/admin/testimonials` | Publier exige `accord: true` |
| `GET /api/admin/videos` | « Nouveautés en vidéo », la plus récente d'abord, sans celles qui sont supprimées |
| `POST /api/admin/videos/envoi` | `{ id? }`. Signature pour envoyer une vidéo droit à Cloudinary, par morceaux, valable une heure. `id` reprend un envoi commencé |
| `POST /api/admin/videos/:id/recue` | L'envoi est fini : le serveur demande la vraie durée à Cloudinary, puis fait préparer la version légère. Plus de 31 s ou de 100 Mo : la vidéo est effacée de Cloudinary, et la réponse est `400` avec `VIDEO_REFUSEE`. Pas encore arrivée : `409 VIDEO_ABSENTE` |
| `PATCH /api/admin/videos/:id` | `{ titre?, articles?, publiee? }`. 3 articles et 20 vidéos en ligne au plus : `409 TROP_DE_VIDEOS` |
| `DELETE /api/admin/videos/:id`, `POST …/restaurer` | Invisible tout de suite, effacée de Cloudinary un jour après. « Annuler » la remet |
| `POST /api/admin/uploads/sign` | Signature d'envoi vers Cloudinary, valable 10 minutes |
| `GET /api/admin/notifications`, `POST …/read` | `{ ids }` ou `{ toutes: true }` |
| `GET /api/admin/stats?jours=1,7 ou 30` | Visiteuses, parcours, provenances, produits |
| `GET /api/admin/visitors`, `GET …/:id` | Journal |

### Réponses

Les types exacts sont dans `packages/shared/src/contrat.ts`, les corps acceptés dans `schemas-admin.ts`. En cas d'écart, ce sont ces fichiers qui comptent.

| Route | Réponse |
| --- | --- |
| `POST login`, `GET moi` | `{ email }` |
| `GET products` | `{ produits: ProduitAdmin[] }`, corbeille comprise |
| `POST products`, `GET` et `PATCH products/:id`, `restaurer`, `dupliquer` | `ProduitAdmin` |
| `GET ventes` | `Ventes`. Une période inconnue donne `jour` |
| `POST variants/:id/vendu` | `201`, `VenteNotee` : `{ venteId, prixUnitaire, stock }` |
| `POST promos` | `{ produits: ProduitAdmin[] }`, les articles changés |
| `GET categories` | `{ categories: CategorieAdmin[] }` |
| `POST categories`, `PATCH categories/:id` | `CategorieAdmin` |
| `GET orders` | `{ commandes: CommandeAdmin[] }` |
| `GET orders/:id`, `POST orders/:id/statut`, `POST orders/:id/effacer-cliente` | `CommandeAdmin` |
| `GET`, `PATCH settings` | `ReglagesAdmin` |
| `GET testimonials` | `{ avis: AvisAdmin[] }` |
| `POST testimonials`, `PATCH testimonials/:id` | `AvisAdmin` |
| `POST uploads/sign` | `{ cloudName, apiKey, timestamp, dossier, signature }` |
| `GET videos` | `{ videos: VideoAdmin[] }` |
| `POST videos/envoi` | `201`, `EnvoiVideo` : `{ id, cloudName, apiKey, timestamp, publicId, signature }`. Champs signés : `overwrite=false`, `public_id`, `timestamp` |
| `POST videos/:id/recue`, `PATCH videos/:id`, `POST videos/:id/restaurer` | `VideoAdmin` |
| `GET notifications` | `{ alertes: Alerte[] }` |
| `GET stats` | `Statistiques` |
| `GET visitors` | `{ visiteuses: VisiteuseResume[] }` |
| `GET visitors/:id` | `VisiteuseDetail` |
| `POST logout`, tous les `DELETE`, `POST categories/ordre`, `POST notifications/read` | `204`, sans corps |

```ts
ProduitAdmin = {
  id, nom, slug, description, matiere: string | null, categorieId,
  prix, prixPromo: number | null, promoDebut, promoFin: string | null,
  statut: "BROUILLON" | "EN_LIGNE" | "MASQUE" | "ARCHIVE",
  archiveLe: string | null,            // date de mise à la corbeille
  misEnAvant: boolean, publieLe: string | null,
  medias: { id, type: "PHOTO" | "VIDEO", cloudinaryId, url, alt }[],
  variantes: { id, taille, couleur, codeCouleur, stock }[],
  lies: string[],                      // « Compléter la tenue »
}
CategorieAdmin = { id, nom, slug, image, visible, guideTailles, nombre }   // nombre : hors corbeille
CommandeAdmin = {
  id, reference, prenom: string | null, telephone: string | null, mode: "LIVRAISON" | "RETRAIT", quartier: string | null,
  paiement: Moyen | null, statut, total, creeLe,       // prenom null : informations de la cliente effacées
  envoiConfirme: boolean,              // la cliente a dit que son message WhatsApp est parti
  lignes: { id, varianteId: string | null, nom, taille, couleur, promo, prixUnitaire, quantite, photo }[],
}
VideoAdmin = {
  id, titre, affiche, url, duree: number,              // en secondes
  prete: boolean,                      // faux : Cloudinary prépare encore la version légère
  publiee: boolean, publieeLe: string | null, creeLe,
  articles: string[],                  // identifiants, dans l'ordre
  vues: number,                        // sur 30 jours
}
ReglagesAdmin = {
  numeroWhatsapp, numeroPaiement, beneficiaire, lienWave: string | null,
  orangeActif: boolean,                // les accès Sonatel existent côté serveur
  seuilStock, tiktok, snapchat, apropos,
  accueil,                             // comme dans la boutique, plus aDeux
}
accueil.aDeux = {                      // absent d'un PATCH : ne change pas
  visible: boolean, titre, phrase,
  duos: { nom, photo: string | null, points: [Point, Point] | null, produits: [string, string] }[],
}
AvisAdmin = { id, nom, message, commandeId: string | null, accord, publie }
Alerte = {
  id, type: "COMMANDE" | "PAIEMENT_A_VERIFIER" | "STOCK_BAS" | "EPUISE" | "PROMO_BIENTOT_FINIE" | "VIDEOS_TRES_VUES",
  message, commandeId, produitId, lue, creeLe,
}
Statistiques = {
  jours, visiteuses, precedentes,      // precedentes : même durée, juste avant
  parJour: { jour, visiteuses }[], parcours: { produitVu, panier, whatsapp },
  provenances: { nom, visiteuses }[], produits: { id, nom, vues, ajouts, commandes }[],
}
VisiteuseResume = { id, numero, provenance, appareil, derniere, panierSansCommande }
VisiteuseDetail = VisiteuseResume & {
  evenements: { action, date, detail, produit: { nom, slug } | null, commande: { id, reference } | null }[],
}
```

`variantes`, à l'envoi, est la liste complète des tailles. Une taille absente de la liste est supprimée.

```ts
{ id, taille, couleur, codeCouleur, changement: 2 }   // taille existante : +2, -1 ou 0, jamais le stock total
{ taille, couleur, codeCouleur, stock: 5 }            // nouvelle taille : son stock de départ, sans id
```

Le serveur ajoute `changement` au stock du moment, en une seule opération : une vente faite pendant la saisie est gardée. Si le stock passait sous zéro, il répond `409 STOCK_INSUFFISANT` et ne change rien dans la fiche.

Dans un formulaire, `promoFin` et `fin` s'envoient comme un jour, `"2026-12-31"` : la promo finit ce jour-là à 23 h 59, heure de Dakar. Ce jour est obligatoire dès qu'il y a un prix promo, et ne peut pas être passé ; sinon, `400` avec le message sur ce champ. Sans prix promo, il s'efface. Une ancienne promo sans date continue : elle est demandée quand la fiche change. Changer seulement `statut`, `variantes` ou `categorieId` ne la demande pas. La réponse donne la date complète.

## Tâches du serveur

Une fois par heure, et au démarrage :

- annuler les commandes en `PAIEMENT_ATTENDU` depuis plus de 24 heures ;
- créer une alerte pour celles en `A_VERIFIER` depuis plus de 24 heures ;
- créer les alertes de promo qui finit le lendemain ;
- cumuler les visites dans `daily_stats`, puis effacer le détail de plus de 30 jours ;
- effacer pour de bon les produits à la corbeille depuis plus de 30 jours, photos Cloudinary comprises, sauf si une commande encore ouverte les contient ;
- effacer les sessions expirées.

Chaque tâche peut tourner deux fois sans créer de doublon.
