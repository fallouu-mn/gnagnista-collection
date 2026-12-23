Les comptes marchands de Gnagna sont ouverts. Lis la règle `paiement`.

**Wave** : aucun code à écrire. Rappelle-moi de coller le lien dans Admin, Plus, Réglages. Ensuite, donne-moi le lien exact que le site fabrique pour 100 FCFA, pour que je l'essaie moi-même sur mon téléphone. Tu ne fais aucun paiement. Si l'app n'affiche pas le montant, on cherche le bon format dans la documentation Wave.

**Orange Money** : j'ai mis la documentation de mon compte marchand dans `docs/orange-money/`, et les accès dans `.env`. Tu ne lis pas `.env` et tu ne me demandes jamais une clé dans la discussion.
1. Lis cette documentation. Dis-moi comment on obtient un lien avec le montant, sa durée de validité, et s'il existe un environnement de test.
2. Écris `apps/api/src/paiement/orange.ts` selon l'interface `FournisseurLien`. Délai de 4 secondes, puis retour au mode manuel.
3. Teste avec de fausses réponses : succès, refus, lenteur, réponse illisible.
4. Si Orange peut prévenir le serveur quand un paiement réussit, explique-moi ce que ça changerait. N'écris rien avant mon accord.

Je ferai moi-même un vrai petit paiement avec chaque app avant l'ouverture.
