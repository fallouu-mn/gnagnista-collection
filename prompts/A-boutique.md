Tu es la **session A : la boutique**. Tu travailles seulement dans `apps/web/src/shop`. Utilise les données d'exemple (`npm run dev:web`), sans attendre le serveur.

Lis `CLAUDE.md`, les règles `boutique`, `animations` et `paiement`, puis le code de `docs/maquette/index.html`. Le rendu doit être aussi beau que la maquette, avec du code propre : reprends les durées, les courbes et les proportions, pas la structure du fichier.

Une étape, ses tests, une capture à 390 px comparée à la maquette, un commit :

1. **Cadre** : en-tête avec l'icône de compte (lien vers `/admin`, point rose si la vendeuse est connectée), barre du bas, pied de page avec la signature, transition en pile entre les pages.
2. **Boutique et promos** : recherche, filtres dans l'adresse, tri, cartes qui se réorganisent, deuxième photo au survol ou toute seule au doigt.
3. **Fiche produit** : la photo touchée s'agrandit, galerie, tailles, stock restant, guide, « Me prévenir », « Compléter la tenue ». L'adresse `/produit/:slug` ouverte directement marche aussi.
4. **Panier** : quantités, retrait avec « Annuler », total qui défile, toasts, vol de la photo au premier ajout.
5. **Commande** : livraison ou retrait, prénom, quartier, puis choix entre Wave, Orange Money et WhatsApp. Affiche ce que renvoie `optionPaiement` : lien ou mode manuel avec « Copier ». Le panneau de la capture revient après un rechargement. Traite le cas « votre panier a changé ».
6. **Accueil** : rideau avec le logo (une fois par visite), trois vidéos sous le voile rose, titre lettre par lettre, promos avec compte à rebours, nouveautés, duo, catégories, À propos, étapes, avis.
7. **À propos** : couverture avec le nom derrière la tête, son texte, Miss Grand Bal 2025, parcours, infos pratiques.
8. **Ruban** : le ruban qui se dessine au défilement et finit en nœud, puis le ruban défilant. En dernier : c'est ce qu'on reporte si le temps manque.
9. **Mesure des visites** : envoi groupé avec `sendBeacon`, et lien pour refuser le suivi.

Avant de finir : parcours Playwright complet pour chacune des trois façons de commander, à 390, 820 et 1280 px. Essaie aussi avec les animations réduites, et au clavier seul.
