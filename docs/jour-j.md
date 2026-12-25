# Liste de contrôle du jour J

À faire dans l'ordre, sur le vrai site, avant de donner l'adresse aux clientes. Si une ligne échoue, on n'ouvre pas : on note, on corrige, on recommence la partie concernée.

Il faut un Android, un iPhone, les apps Wave, Max it (Orange Money), WhatsApp, TikTok et Snapchat, et Gnagna avec son téléphone.

## 1. Avant de commencer

- [ ] Accord des deux personnes filmées, et du photographe
- [ ] Accord de Gnagna sur le texte de la page À propos
- [ ] Au moins 15 produits prêts, avec photos, prix et stock
- [ ] Les vrais avis, avec le nom que chaque cliente accepte d'afficher

## 2. Le site vient d'être mis en ligne

- [ ] Le journal de Render dit : `Base prête : 3 catégories, 0 produits en ligne, 0 avis publié.`
- [ ] La boutique est vide : « Les premiers articles arrivent bientôt. »
- [ ] L'admin ne montre aucun produit, aucune commande, aucune visite, aucun avis
- [ ] Le cadenas s'affiche à côté de l'adresse
- [ ] Le journal de Render dit `"parCloudinary":4`
- [ ] La page `/essai` dit « Bon réglage » (pendant l'essai seulement)
- [ ] Une sauvegarde Neon est faite

## 3. Gnagna prépare sa boutique, sur son téléphone

- [ ] Elle se connecte sur `/admin`
- [ ] Plus, Réglages : numéro WhatsApp, numéro de paiement et bénéficiaire sont justes
- [ ] Elle publie un premier produit avec de vraies photos, en moins de 2 minutes
- [ ] Les photos s'affichent dans la boutique
- [ ] Elle saisit les avis dans Plus, Témoignages : ils paraissent en entier sur l'accueil
- [ ] Elle remplit le guide des tailles de chaque catégorie
- [ ] Elle relie les vidéos de l'accueil à de vrais produits

## 4. Sur l'Android, puis sur l'iPhone

Cochez les deux.

| À vérifier | Android | iPhone |
| --- | --- | --- |
| L'accueil s'ouvre, le rideau se lève, les vidéos jouent | [ ] | [ ] |
| La musique ne part qu'au toucher, et s'arrête quand on quitte le site | [ ] | [ ] |
| Chercher, filtrer, ouvrir une fiche, revenir avec Retour | [ ] | [ ] |
| Un article sans pièce affiche « Sold out » | [ ] | [ ] |
| Commander 3 articles, dont un en promo : le total du message WhatsApp est exact | [ ] | [ ] |
| Commander avec retrait sur place : le quartier n'est pas demandé | [ ] | [ ] |
| Fermer le navigateur, le rouvrir : le panier est toujours là | [ ] | [ ] |
| Couper la connexion : le site le dit, sans page blanche | [ ] | [ ] |
| Refuser le suivi, puis commander : tout marche | [ ] | [ ] |
| Envoyer un lien de produit dans WhatsApp : photo, nom et prix apparaissent | [ ] | [ ] |

Annulez ensuite ces commandes d'essai dans l'admin : le stock doit revenir.

## 5. Depuis TikTok et Snapchat

Ces apps ouvrent le site dans leur propre navigateur, plus limité. Mettez le lien dans un message à vous-même, avec `?src=tiktok` ou `?src=snapchat` au bout.

- [ ] TikTok, Android : ouvrir, ajouter au panier, commander, WhatsApp s'ouvre
- [ ] TikTok, iPhone : pareil
- [ ] Snapchat, Android : pareil
- [ ] Snapchat, iPhone : pareil
- [ ] Admin, Plus, Visites : les visites portent la bonne provenance

## 6. Un petit paiement réel avec chaque app

Créez un produit d'essai à 100 FCFA, avec 2 pièces. Payez depuis un compte qui n'est pas celui de Gnagna.

Pour **Wave**, puis pour **Orange Money** :

- [ ] Le montant affiché sur le site est 100 FCFA
- [ ] Le nom affiché dans l'app avant de valider est bien celui de **Gnagna Diouf**. Sinon, arrêtez : le numéro est faux
- [ ] Après le paiement, revenir sur le site : le panneau de la capture est toujours là
- [ ] « J'ai payé, envoyer ma capture » ouvre WhatsApp avec la bonne référence
- [ ] L'alerte arrive dans l'admin en 30 secondes au plus
- [ ] Gnagna voit l'argent **dans son app**, puis touche « Argent reçu »
- [ ] Le stock a baissé d'une pièce

Puis supprimez le produit d'essai.

## 7. La connexion de Gnagna est bien protégée

Le site bloque un appareil après 5 mots de passe faux. Il faut vérifier que, chez Render, il distingue bien les connexions entre elles.

- [ ] Sur un téléphone en Wi-Fi : entrer 6 fois un faux mot de passe. Le dernier essai dit « Trop d'essais »
- [ ] Tout de suite après, sur **un autre téléphone, en données mobiles** : Gnagna se connecte normalement

Si le deuxième téléphone est bloqué lui aussi, **n'ouvrez pas** : le site prend toutes les visiteuses pour une seule. La page `/essai` donne la valeur à mettre dans `RELAIS` : voir `docs/exploitation.md`.

## 8. Dernières vérifications

- [ ] Trois clientes commandent sans aide
- [ ] PageSpeed Insights sur l'accueil et une fiche : noter les résultats dans `docs/avancement.md`
- [ ] Les commandes et produits d'essai sont annulés ou supprimés
- [ ] Une nouvelle sauvegarde Neon est faite
- [ ] Le site est passé à l'offre payante, et `/robots.txt` contient une ligne `Sitemap:`

Ouvrez la boutique. Le premier soir, gardez l'admin et les journaux de Render sous les yeux.
