/**
 * Le rideau d'arrivée. Ce petit fichier passe avant le reste du site : la cliente voit la marque pendant que la boutique se charge.
 * Il pose le rideau, joue le logo et lève le rideau tout seul, 1,8 seconde plus tard au plus, même si la boutique n'est pas prête.
 * La boutique suit : src/shop/cadre/etatRideau.ts.
 */
(() => {
  // L'espace vendeuse n'a pas ce lien (index.html).
  const horsBoutique = /^\/(admin|ui)(\/|$)/.test(location.pathname);
  document.getElementById('evitement').hidden = horsBoutique;
  let vu = false;
  try { vu = sessionStorage.getItem('gc-rideau') === '1'; } catch { /* navigation privée : il revient à chaque page */ }
  // Une fois par visite, jamais dans l'espace vendeuse, jamais si les animations sont réduites.
  if (vu || horsBoutique || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try { sessionStorage.setItem('gc-rideau', '1'); } catch { /* pareil */ }

  /** Le logo se dessine, puis le rideau monte : 1,8 seconde en tout. */
  const LOGO = 1100;
  const MONTEE = 700;

  const rideau = document.createElement('div');
  rideau.id = 'rideau';
  rideau.dataset.testid = 'rideau';
  rideau.ariaHidden = 'true';
  rideau.className = 'satin-ouverture fixed inset-0 z-90 grid cursor-pointer place-items-center shadow-[0_20px_60px_#d8115944]';
  const logo = document.createElement('div');
  logo.className = "relative aspect-[944/760] w-[min(70vw,440px,62vh)] before:absolute before:top-1/2 before:left-1/2 before:aspect-square before:w-[132%] before:-translate-1/2 before:rounded-full before:bg-blanc before:content-['']";
  const images = ['l-leaf', 'l-woman', 'l-crown', 'l-text'].map((couche) => {
    const image = new Image();
    image.alt = '';
    image.className = 'invisible absolute inset-0 size-full object-contain';
    image.src = `/marque/${couche}.webp`;
    return image;
  });
  logo.append(...images);
  rideau.append(logo);
  document.body.prepend(rideau);
  document.body.style.overflow = 'hidden';
  const pose = performance.now();

  // Prévue dès maintenant : la carte graphique la joue à l'heure, même si le téléphone est occupé à préparer la boutique.
  // L'arrondi est à part, car lui se redessine à chaque image.
  const option = { duration: MONTEE, delay: LOGO, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'forwards' };
  const montee = rideau.animate([{ transform: 'none' }, { transform: 'translateY(-112%)' }], option);
  const arrondi = rideau.animate([{ borderRadius: '0 0 0 0/0 0 0 0' }, { borderRadius: '0 0 50% 50%/0 0 18% 18%', offset: 0.45 }, { borderRadius: '0 0 50% 50%/0 0 8% 8%' }], option);

  window.rideauLeve = new Promise((suite) => {
    const lever = () => {
      if ('leve' in rideau.dataset) return;
      rideau.dataset.leve = '';
      document.body.style.overflow = '';
      if (montee.currentTime < LOGO) montee.currentTime = arrondi.currentTime = LOGO;
      suite();
    };
    setTimeout(lever, LOGO);
    // La cliente n'attend pas : un toucher ou une touche le lève.
    rideau.addEventListener('click', lever, { once: true });
    addEventListener('keydown', lever, { once: true });
  });
  window.rideauParti = montee.finished.then(() => { rideau.remove(); });

  /** Les feuilles poussent, la silhouette entre, la couronne se pose, le nom s'écrit. Connexion lente : le même dessin, dans le temps qui reste. */
  const jouer = () => {
    const reste = LOGO - 50 - (performance.now() - pose);
    images.forEach((image) => { image.style.visibility = 'visible'; });
    if (reste < 250) return;
    const vitesse = Math.min(1, reste / 1450);
    const entrer = (image, etapes, duree, delai) => image.animate(etapes, { duration: duree * vitesse, delay: delai * vitesse, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
    const [feuilles, silhouette, couronne, nom] = images;
    entrer(feuilles, [{ clipPath: 'inset(100% 0 0)', transform: 'translateY(6%)' }, { clipPath: 'inset(0)', transform: 'none' }], 800, 150);
    entrer(silhouette, [{ transform: 'translateX(-42%)', clipPath: 'inset(0 0 0 60%)' }, { transform: 'none', clipPath: 'inset(0)' }], 850, 250);
    entrer(nom, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], 700, 650);
    entrer(couronne, [{ transform: 'translateY(-90%)' }, { transform: 'translateY(3%)', offset: 0.65 }, { transform: 'none' }], 600, 850);
  };
  Promise.allSettled(images.map((image) => image.decode())).then(jouer);
})();
