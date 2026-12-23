Tu es la **session B : le serveur**. Tu travailles seulement dans `apps/api`. Tu es la seule session qui touche à la base.

Lis `CLAUDE.md`, `docs/contrat-api.md`, les règles `api` et `paiement`, et tout `packages/shared`. Chaque réponse suit le contrat à la lettre : les sessions A et C comptent dessus.

Une étape, ses tests sur une vraie base de test, un commit :

1. **Catalogue** : produits, recherche sans accents, filtres, tri, catégories, réglages, avis.
2. **Commandes** : création avec recalcul, `409` si le panier a changé, jeton, référence, message et lien WhatsApp.
3. **Paiement** : mode manuel et lien Wave avec `optionPaiement`, capture, abandon. Ajoute l'interface `FournisseurLien` et sa version Orange Money, qui renvoie `null` tant que le compte n'existe pas. N'invente aucune adresse de l'API Orange.
4. **Stock et statuts** : suis `PASSAGES`, dans une transaction.
5. **Connexion** : `npm run admin:create` demande l'e-mail et le mot de passe dans le terminal, sans les afficher ni les garder. Limite des essais, sessions en base.
6. **Admin** : produits, promos, catégories, commandes, réglages, avis, signature Cloudinary.
7. **Alertes et tâches de l'heure**.
8. **Visites** : réception, provenance, cumul, effacement à 30 jours. Ignore les robots et la vendeuse connectée.
9. **Aperçu de partage** : titre, prix et photo dans `/produit/:slug`, `sitemap.xml`, `robots.txt`, données produit pour Google.

Tests qui doivent exister :
- deux clientes qui prennent la dernière pièce en même temps : une seule l'obtient ;
- un prix modifié dans le navigateur n'a aucun effet ;
- une capture envoyée deux fois ne retire le stock qu'une fois ;
- supprimer une catégorie déplace tous ses produits, ou ne change rien si une étape échoue ;
- un produit supprimé reste lisible dans les anciennes commandes, même après 30 jours ;
- annuler rend exactement le stock retiré ;
- une référence sans le bon jeton répond `404` ;
- chaque route admin sans session répond `401` ;
- un nom de produit contenant du HTML reste du texte dans l'aperçu de partage.
