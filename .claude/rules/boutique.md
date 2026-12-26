---
paths:
  - "apps/web/src/shop/**"
  - "apps/web/src/ui/**"
---
# Boutique

- Couleurs : rose vif `#D81159`, ruban `#F5508F`, tendre `#FBC4D6`, voile `#FDEEF3`, noir, blanc. Pas d'autre couleur, sauf le bleu et l'orange des deux moyens de paiement.
- Titres en Gloock, textes en Figtree, servis par le site (paquets `@fontsource`). Jamais de titre tout en majuscules.
- Photos produit au format 3:4, angles droits. Boutons arrondis.
- Téléphone : logo centré en haut, barre en bas (Accueil, Boutique, Promos, WhatsApp, Panier). Ordinateur : menu en haut, bouton WhatsApp flottant dès l'arrivée sur l'accueil, au défilement ailleurs. Un bouton flottant se réduit, puis s'efface, plutôt que de cacher un prix, un texte ou un bouton (`cadre/useDegage.ts`).
- Filtres et recherche vivent dans l'adresse de la page.
- Le panier, le prénom, le quartier et le mode de livraison sont gardés sur l'appareil. Le panier garde des identifiants, et le dernier prix vu (`prixVu`) seulement pour dire qu'il a changé, jamais pour calculer.
- Ce que la vendeuse change arrive seul sur la page ouverte (`shop/cadre/useDirect.ts`). Un composant doit supporter que ses données changent sous lui : moins de vidéos, une taille ou un article en moins, sans perdre la saisie.
- Livraison : prénom et quartier obligatoires. Retrait sur place : prénom seulement.
- Une catégorie vide s'affiche avec « Bientôt », même si elle a une photo. Sa photo est celle choisie par la vendeuse, ou rien : jamais celle d'un article.
- « Plus que 2 » et « Dernière pièce » suivent la taille choisie et le vrai stock.
- Témoignages : sans photo, un toutes les 7 secondes, pause au toucher et au survol, texte de 28 à 44 px jamais coupé. Section cachée s'il n'y en a aucun.
- Musique d'ambiance : après l'ouverture, une carte propose « Écouter », « Plus tard » ou « Non merci ». Elle ne bloque pas la page et se range dans le bouton Musique si la cliente fait défiler. Ce bouton reste fixe, en haut à gauche dans l’en-tête sur téléphone, en bas à gauche au-delà, pour couper ou remettre la musique.
- La musique ne démarre jamais sans un toucher. Le fichier se charge à ce moment-là seulement. Un toucher la coupe tout de suite, par `pause()`, jamais par le volume (l'iPhone l'ignore). L'icône suit le lecteur. Ce bouton et le bouton pause des vidéos ne sont jamais reliés. Elle se coupe quand la page est cachée (WhatsApp, Wave, écran éteint) et continue d'une page à l'autre. « Plus tard » : on repropose après 12 heures. « Écouter » ou « Non merci » : on ne repropose plus. Absente de l'admin.
