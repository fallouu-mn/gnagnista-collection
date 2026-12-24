let observateur: IntersectionObserver | undefined;

/** À mettre en `ref` : pose `data-dedans` la première fois que l'élément entre dans l'écran. */
export function entree(element: HTMLElement | null) {
  if (!element) return;
  observateur ??= new IntersectionObserver((vus) => vus.forEach(({ isIntersecting, target }) => {
    if (!isIntersecting) return;
    target.setAttribute('data-dedans', '');
    observateur!.unobserve(target);
  }), { threshold: 0.12 });
  observateur.observe(element);
  return () => observateur!.unobserve(element);
}
