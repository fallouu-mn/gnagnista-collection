/** Panneaux ouverts, du plus ancien au plus récent. Seul le dernier répond ; la page derrière est inerte. */
const ouverts: { element: HTMLElement; fermer: () => void }[] = [];
let debordement = '';

function appliquer(): void {
  for (const id of ['racine', 'evitement']) document.getElementById(id)?.toggleAttribute('inert', ouverts.length > 0);
  ouverts.forEach(({ element }, i) => element.toggleAttribute('inert', i < ouverts.length - 1));
}

const echap = (e: KeyboardEvent) => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  e.preventDefault();
  ouverts.at(-1)?.fermer();
};

export function empiler(element: HTMLElement, fermer: () => void): () => void {
  const entree = { element, fermer };
  if (ouverts.length === 0) {
    debordement = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', echap);
  }
  ouverts.push(entree);
  appliquer();
  return () => {
    ouverts.splice(ouverts.indexOf(entree), 1);
    element.removeAttribute('inert');
    appliquer();
    if (ouverts.length > 0) return;
    document.body.style.overflow = debordement;
    document.removeEventListener('keydown', echap);
  };
}
