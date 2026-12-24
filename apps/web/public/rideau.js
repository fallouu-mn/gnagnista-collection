/**
 * Le rideau d'arrivée. Ce petit fichier passe avant le reste du site : la cliente voit la marque pendant que la boutique se charge.
 * Il pose le rideau et joue le logo. La boutique le lève : src/shop/cadre/leverRideau.ts.
 */
(() => {
  let vu = false;
  try { vu = sessionStorage.getItem('gc-rideau') === '1'; } catch { /* navigation privée : il revient à chaque page */ }
  // Une fois par visite, jamais dans l'espace vendeuse, jamais si les animations sont réduites.
  if (vu || /^\/(admin|ui)(\/|$)/.test(location.pathname) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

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

  /** Les feuilles poussent, la silhouette entre, la couronne se pose, le nom s'écrit. */
  const jouer = () => {
    const option = (duration, delay) => ({ duration, delay, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' });
    const [feuilles, silhouette, couronne, nom] = images;
    feuilles.animate([{ clipPath: 'inset(100% 0 0)', transform: 'translateY(6%)' }, { clipPath: 'inset(0)', transform: 'none' }], option(800, 150));
    silhouette.animate([{ transform: 'translateX(-42%)', clipPath: 'inset(0 0 0 60%)' }, { transform: 'none', clipPath: 'inset(0)' }], option(850, 250));
    nom.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0)' }], option(700, 650));
    couronne.animate([{ transform: 'translateY(-90%)' }, { transform: 'translateY(3%)', offset: 0.65 }, { transform: 'none' }], option(600, 850));
    images.forEach((image) => { image.style.visibility = 'visible'; });
  };

  /** Promesse tenue quand le rideau peut monter : 'fini' après l'animation, 'touche' si la cliente n'attend pas. */
  window.rideauPret = new Promise((pret) => {
    const toucher = () => pret('touche');
    rideau.addEventListener('click', toucher, { once: true });
    addEventListener('keydown', toucher, { once: true });
    // Connexion lente : on attend un peu le logo, jamais longtemps.
    const patience = new Promise((suite) => { setTimeout(suite, 1200); });
    Promise.race([Promise.allSettled(images.map((image) => image.decode())), patience]).then(() => { jouer(); setTimeout(() => pret('fini'), 1900); });
  });
})();
