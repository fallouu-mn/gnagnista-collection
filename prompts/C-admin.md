Tu es la **session C : l'espace vendeuse**. Tu travailles seulement dans `apps/web/src/admin`. Utilise les données d'exemple (`npm run dev:web`), sans attendre le serveur.

Lis `CLAUDE.md`, les règles `admin` et `paiement`, puis `docs/maquette/admin.js`. Gnagna utilisera cet espace tous les jours sur son téléphone ou sa tablette : la simplicité passe avant tout.

Une étape, ses tests, une capture à 390 et 820 px, un commit :

1. **Connexion et cadre** : page de connexion comme dans la maquette (e-mail, mot de passe, « Voir », message pour les clientes), déconnexion dans Plus, quatre onglets, cloche d'alertes, retour, bouton « Voir ma boutique ».
2. **Produits** : liste, recherche, stock avec « Vendu », masquer, dupliquer, supprimer, corbeille avec « Remettre ».
3. **Ajouter un produit** : Photos, Infos, Tailles. Photos réduites sur le téléphone avant l'envoi, avec progression et reprise. Ordre au doigt. Nouvelle catégorie sans quitter l'écran. « La cliente verra −25 % ». Aperçu. Brouillon gardé.
4. **Promos** : un ou plusieurs produits, date de fin.
5. **Commandes** : à traiter d'abord, recherche, statuts. « À vérifier » affiche le montant exact à chercher dans Wave ou Orange Money, puis « Argent reçu » ou « Pas reçu ».
6. **Catégories** : créer, renommer, ordonner, supprimer (en choisissant où ranger les produits), image, guide des tailles.
7. **À propos** : tous les champs du contrat, photo, pourcentage complété.
8. **Témoignages** : message WhatsApp prêt à envoyer (1, 2 ou 3), accord obligatoire avant de publier, modification et suppression.
9. **Réglages** : numéro WhatsApp, numéro de paiement, nom du bénéficiaire, lien Wave vérifié par `lienWaveValide`, seuil de stock, vidéos et textes de l'accueil. Un encadré explique où trouver le lien dans l'app Wave Business. Orange Money affiche « En attente du compte marchand » ou « Actif ».
10. **Visites et journal**.

Avant de finir : avec Playwright à 390 px, ajoute un produit complet et compte les touchers. S'il en faut plus de 15, hors saisie du texte, simplifie.
