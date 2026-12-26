---
paths:
  - "apps/web/src/shop/**"
  - "apps/web/src/ui/**"
---
# Animations

La maquette donne les durées et les courbes. Motion est la seule bibliothèque.

- Anime `transform` et `opacity`. Exceptions déjà validées : `clip-path` pour dévoiler une photo, flou sur les petites icônes, tracé du ruban.
- Une animation ne bloque jamais un clic. Si on navigue pendant une transition, elle se termine tout de suite.
- Entrées par glissement, pas de simple fondu.
- Une seule chose attire l'œil à la fois. Le reste s'assombrit quand un panneau s'ouvre.
- Ce qui sert souvent bouge peu : la photo vole vers le panier au premier ajout seulement.
- Toute boucle (vidéos, ruban défilant, titre lettre par lettre, étoiles) s'arrête hors de l'écran et quand l'onglet est caché.
- `prefers-reduced-motion` : plus de grand mouvement, tout le contenu reste visible. Le rideau et le voile deviennent des fondus. Les vidéos d'accueil jouent, et la bande défile plus lentement : l'économie de batterie de certains téléphones active ce réglage sans que la cliente le sache. Le bouton pause arrête les deux.
- Écran tactile : pas de survol. La deuxième photo se dévoile seule, un article à la fois, une fois chargée.
- Une photo entièrement cachée par `clip-path` ne se charge pas avec `loading="lazy"` dans Chrome : demande-la avant de la dévoiler, ou laisse-la derrière une autre.
- Le petit rideau d'une nouveauté attend sa photo, 4 secondes au plus.
- Garde le rebond naturel du téléphone. Ne remplace jamais le défilement du navigateur.
- Vise 60 images par seconde avec le processeur ralenti 4 fois dans Chrome.
