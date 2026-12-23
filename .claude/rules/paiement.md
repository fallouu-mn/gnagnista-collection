---
paths:
  - "packages/shared/**"
  - "apps/api/**"
  - "apps/web/src/shop/**"
  - "apps/web/src/admin/**"
---
# Paiement Wave et Orange Money

**Les comptes marchands ne sont pas encore ouverts.** Le code doit marcher dès maintenant en mode manuel, puis passer en mode lien sans changer le code.

| | Mode manuel (aujourd'hui) | Mode lien (comptes ouverts) |
| --- | --- | --- |
| Wave | La cliente copie le numéro et le montant | Le lien `https://pay.wave.com/m/…` collé dans Réglages ; le site ajoute `?amount=` |
| Orange Money | Pareil | Le serveur demande un lien à Sonatel pour chaque commande |

- `optionPaiement()` de `packages/shared` choisit le mode. L'interface affiche ce qu'elle renvoie, sans autre condition.
- Montant = total des articles, sans la livraison, calculé par le serveur.
- Étapes : `PAIEMENT_ATTENDU` à la création, `A_VERIFIER` quand la cliente touche « J'ai payé » (le stock est réservé), puis `CONFIRMEE` ou `ANNULEE` par la vendeuse.
- Le panneau de paiement revient après un rechargement de la page : garde la référence et le jeton sur l'appareil.
- Le lien WhatsApp ne peut pas joindre une image. Le texte dit à la cliente d'ajouter sa capture.
- Un lien Wave dont le domaine n'est pas exactement `pay.wave.com` est refusé.
- Orange Money : `apps/api/src/paiement/orange.ts` suit l'interface `FournisseurLien`. **N'invente ni adresse ni champ d'API** : tant que la documentation du compte marchand n'est pas dans `docs/orange-money/`, le fournisseur renvoie `null` et le mode manuel s'applique.
- Si Orange ne répond pas en 4 secondes, passe en mode manuel. La commande ne doit jamais échouer pour ça.
