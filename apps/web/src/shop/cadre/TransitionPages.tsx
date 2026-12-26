import { Component, createRef, type MouseEvent, type ReactNode } from 'react';

interface Props { /** Change quand on change de page, pas quand un filtre change. */ cle: string; reduit: boolean; children: ReactNode }

/** La photo qui passe d'une page à l'autre : d'où elle part, et quel article elle montre. */
interface PhotoEnVol { slug: string; image: HTMLImageElement; de: DOMRect }
interface Avant { copie: HTMLElement; photo: PhotoEnVol | null }

const PILE = { duration: 680, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'both' } as const;
const VOL = { duration: 400, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' } as const;
const MONTE = [{ transform: 'translateY(100vh)' }, { transform: 'none' }];

const slugDe = (cle: string) => /^\/produit\/([^/]+)/.exec(cle)?.[1];
const aLecran = (b: DOMRect) => b.width > 0 && b.bottom > 60 && b.top < innerHeight - 60 && b.right > 0 && b.left < innerWidth;

/**
 * Passe d'une page à l'autre.
 * - La pile : la page quittée recule, deux bandes roses puis la nouvelle page montent par le bas.
 * - La photo : du catalogue à la fiche, la photo touchée s'agrandit. Au retour, elle reprend sa place.
 * L'ancienne page est une simple copie de ce qui était à l'écran : la nouvelle est réelle et utilisable tout de suite.
 */
export class TransitionPages extends Component<Props, object, Avant | null> {
  private scene = createRef<HTMLDivElement>();
  private page = createRef<HTMLDivElement>();
  private touchee: HTMLImageElement | null = null;
  private enCours: Animation[] = [];

  /** Appelé juste avant que React remplace la page : dernier moment pour la copier. */
  override getSnapshotBeforeUpdate(avant: Props): Avant | null {
    const page = this.page.current;
    if (avant.cle === this.props.cle || !page) return null;
    this.finir();
    const photo = this.photoEnVol(slugDe(avant.cle), slugDe(this.props.cle));
    const copie = page.cloneNode(true) as HTMLElement;
    copie.querySelectorAll('video').forEach((v) => v.remove());
    // Une copie perd les animations lancées par le code : les mots de la bande y gardent la place qu'ils avaient.
    const mots = copie.querySelectorAll<HTMLElement>('[data-bande] > *');
    page.querySelectorAll('[data-bande] > *').forEach((m, i) => { mots[i]!.style.transform = getComputedStyle(m).transform; });
    copie.style.translate = `0 ${-scrollY}px`;
    return { copie, photo };
  }

  private photoEnVol(ancien: string | undefined, nouveau: string | undefined): PhotoEnVol | null {
    const image = nouveau ? this.touchee : this.page.current!.querySelector<HTMLImageElement>('[data-photo-fiche]');
    const slug = nouveau ?? ancien;
    this.touchee = null;
    if (!image || !slug || (nouveau && image.dataset.photo !== nouveau)) return null;
    const place = image.getBoundingClientRect();
    // La galerie montre peut-être une autre photo : la première repart de la même place.
    const galerie = nouveau || aLecran(place) ? null : image.closest('[data-galerie]')?.getBoundingClientRect();
    const de = galerie ? new DOMRect(galerie.left, galerie.top, place.width, place.height) : place;
    return aLecran(de) ? { slug, image, de } : null;
  }

  override componentDidUpdate(_avant: Props, _etat: object, avant: Avant | null): void {
    if (!avant) return;
    const page = this.page.current!;
    // Le clavier et les lecteurs d'écran repartent du début de la nouvelle page.
    page.focus({ preventScroll: true });
    if (this.props.reduit) {
      this.suivre([page.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 })]);
      return;
    }
    const cadre = document.createElement('div');
    cadre.className = 'fixed inset-0 z-1 origin-[50%_40%] overflow-clip bg-blanc';
    cadre.append(avant.copie);
    const cible = avant.photo && this.placeDe(avant.photo.slug);
    if (avant.photo && cible) this.vol(cadre, page, avant.photo, cible);
    else this.pile(cadre, page);
  }

  override componentWillUnmount(): void { this.finir(); }

  /** Où la photo doit arriver : la galerie de la fiche, ou la carte dans la grille. */
  private placeDe(slug: string): HTMLElement | null {
    const surFiche = slugDe(this.props.cle);
    const images = [...this.page.current!.querySelectorAll<HTMLElement>(surFiche ? '[data-photo-fiche]' : `[data-photo="${CSS.escape(slug)}"]`)];
    return images.find((i) => aLecran(i.getBoundingClientRect())) ?? null;
  }

  private pile(cadre: HTMLElement, page: HTMLElement): void {
    const bandes = ['bg-tendre', 'bg-ruban'].map((couleur) => {
      const bande = document.createElement('div');
      bande.className = `fixed inset-0 z-2 ${couleur}`;
      return bande;
    });
    this.scene.current!.replaceChildren(cadre, ...bandes);
    this.suivre([
      cadre.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(7%) scale(.94)', opacity: 0.35 }], PILE),
      bandes[0]!.animate(MONTE, PILE),
      bandes[1]!.animate(MONTE, { ...PILE, delay: 80 }),
      page.animate(MONTE, { ...PILE, delay: 170 }),
    ]);
  }

  private vol(cadre: HTMLElement, page: HTMLElement, { image, de }: PhotoEnVol, cible: HTMLElement): void {
    const a = cible.getBoundingClientRect();
    const photo = image.cloneNode() as HTMLImageElement;
    photo.removeAttribute('data-photo');
    photo.loading = 'eager';
    photo.className = 'fixed z-4 max-w-none object-cover';
    Object.assign(photo.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, objectPosition: getComputedStyle(cible).objectPosition });
    this.scene.current!.replaceChildren(cadre, photo);
    // Même centre et même taille qu'au départ. Ce qui dépasse de l'ancien cadre est rogné.
    const echelle = Math.max(de.width / a.width, de.height / a.height);
    const x = de.left + de.width / 2 - (a.left + a.width / 2);
    const y = de.top + de.height / 2 - (a.top + a.height / 2);
    const rogneX = (1 - de.width / (a.width * echelle)) * 50;
    const rogneY = (1 - de.height / (a.height * echelle)) * 50;
    this.suivre([
      page.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }),
      // La vraie photo attend que l'autre arrive : on n'en voit jamais deux.
      cible.animate([{ opacity: 0 }, { opacity: 0 }], VOL),
      ...[...page.querySelectorAll('[data-entre]')].map((e) => e.animate([{ transform: 'translateY(70px)' }, { transform: 'none' }], VOL)),
      photo.animate([{ transform: `translate(${x}px, ${y}px) scale(${echelle})`, clipPath: `inset(${rogneY}% ${rogneX}%)` }, { transform: 'none', clipPath: 'inset(0% 0%)' }], VOL),
    ]);
  }

  private suivre(animations: Animation[]): void {
    this.enCours = animations;
    animations.at(-1)!.onfinish = () => this.finir();
  }

  /** Termine tout de suite : une transition ne retarde jamais la navigation suivante. */
  private finir(): void {
    this.enCours.forEach((a) => a.cancel());
    this.enCours = [];
    this.scene.current?.replaceChildren();
  }

  private noter = (e: MouseEvent): void => {
    this.touchee = (e.target as Element).closest('a')?.querySelector<HTMLImageElement>('[data-photo]') ?? null;
  };

  override render(): ReactNode {
    return (
      <div className="relative isolate">
        <div ref={this.scene} aria-hidden="true" inert data-testid="transition" />
        <div key={this.props.cle} ref={this.page} tabIndex={-1} onClickCapture={this.noter} data-page className="relative z-3 bg-blanc pt-entete outline-none tablette:pt-entete-ordi">{this.props.children}</div>
      </div>
    );
  }
}
