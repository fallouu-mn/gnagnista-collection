let observateur: IntersectionObserver | undefined;
const suites = new WeakMap<Element, () => void>();

/** Fait quelque chose la première fois que l'élément entre dans l'écran. Rend de quoi annuler. */
export function guetter(element: Element, faire: () => void): () => void {
  observateur ??= new IntersectionObserver((vus) => vus.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    observateur!.unobserve(target);
    suites.get(target)?.();
  }), { threshold: 0.12 });
  suites.set(element, faire);
  observateur.observe(element);
  return () => observateur!.unobserve(element);
}

/** À mettre en `ref` : pose `data-dedans` la première fois que l'élément entre dans l'écran. */
export function entree(element: HTMLElement | null) {
  if (!element) return;
  return guetter(element, () => element.setAttribute('data-dedans', ''));
}
