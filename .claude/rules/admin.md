---
paths:
  - "apps/web/src/admin/**"
---
# Espace vendeuse

Gnagna l'utilise sur son téléphone ou sa tablette, sans formation.

- Référence : `docs/maquette/admin.js`, visible dans la maquette par l'icône de compte en haut à droite.
- Entrée : l'icône de compte de la boutique mène à `/admin`. Sans session, la page de connexion s'affiche. Avec une session, elle va droit au tableau de bord.
- La page de connexion dit aux clientes qu'elles n'ont pas besoin de compte, avec un lien vers la boutique. Pas de bouton « Créer un compte ».
- Quatre onglets en bas : Accueil, Produits, Commandes, Plus. Aucune transition de page.
- Ajouter un produit : Photos, Infos, Tailles. Moins de 2 minutes en tout.
- Le brouillon est gardé sur l'appareil à chaque saisie.
- Chaque action se confirme par un toast, avec « Annuler » quand c'est possible.
- Tout ce que la vendeuse ajoute se modifie et se supprime : produit, photo, taille, promo, catégorie, avis, vidéo et texte d'accueil. Chaque suppression offre « Annuler » dans le toast, sans fenêtre de confirmation.
- Mots de tous les jours : « Masquer », pas « Dépublier ». Les erreurs disent quoi faire.
- Tablette (761 px et plus) : listes sur deux colonnes, boutons plus grands.
- Alertes dans l'admin seulement, sans e-mail ni SMS, rafraîchies toutes les 30 secondes.
- Une commande « À vérifier » rappelle de contrôler l'app Wave ou Orange Money : une capture peut être fausse.
- Changer le numéro WhatsApp ou un lien de paiement redemande le mot de passe.
