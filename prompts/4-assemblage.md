Les trois sessions sont fusionnées dans `main`, dans l'ordre B, C, A. Lis `docs/avancement.md`.

Ta mission : faire marcher l'ensemble avec le vrai serveur, puis le rendre rapide.

1. Lance tout avec `VITE_MOCK` désactivé. Corrige chaque écart avec `docs/contrat-api.md`, du côté qui a tort.
2. Déroule toute la section Recette du cahier des charges avec Playwright. Écris dans `docs/avancement.md` ce qui passe, ce qui échoue et ce qui demande un vrai téléphone.
3. Vérifie que ce que fait la vendeuse se voit tout de suite dans la boutique : nouveau produit, catégorie, promo, texte À propos.
4. Performance sur mobile : Lighthouse 85 ou plus, image principale en moins de 2,5 s, 60 images par seconde avec le processeur ralenti 4 fois. Vérifie que le code de l'admin n'est pas chargé par la boutique.
5. Relis la sécurité : routes admin, jetons, limites, textes échappés, secrets absents du dépôt et de son historique.

Corrige au fur et à mesure, un commit par sujet. Termine par la liste honnête de ce qui n'est pas vérifié.
