---
paths:
  - "apps/api/**"
---
# Serveur

- Chaque entrée passe par un schéma Zod de `packages/shared`. Une erreur renvoie `{ erreur: { code, message, champs? } }` avec un message affichable en français.
- Session admin en base, cookie `httpOnly`, `secure`, `sameSite=lax`. Mot de passe haché avec `@node-rs/argon2`.
- Toute route `/api/admin/*` exige la session. Les écritures vérifient aussi l'en-tête `Origin`.
- Limites : 5 connexions par quart d'heure, 10 commandes par heure et par visiteuse. `trust proxy` vaut `RELAIS` (1 par défaut) ; la page `/essai` dit la bonne valeur.
- Une route = un service testable. La logique ne vit pas dans la route.
- Le fuseau est celui de Dakar (UTC+0). Une promo finit à 23 h 59 le jour choisi.
- Supprimer un produit le met à la corbeille 30 jours. Les commandes gardent leur copie du nom, de la taille et du prix.
- Une commande s'annule, elle ne se supprime pas : c'est la trace des ventes et du stock. La vendeuse peut en effacer la cliente : `prenom` vaut alors `null`, et rien ne doit refaire le lien avec sa visite.
- Pour `/produit/:slug`, le serveur ajoute titre, prix et photo dans la page (aperçu WhatsApp). Échappe toujours ces valeurs.
- Ne journalise ni prénom, ni téléphone, ni quartier, ni jeton. Le journal des visites non plus.
