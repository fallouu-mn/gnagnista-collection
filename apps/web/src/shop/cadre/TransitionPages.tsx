import { Component, createRef, type ReactNode } from 'react';

interface Props { /** Change quand on change de page, pas quand un filtre change. */ cle: string; reduit: boolean; children: ReactNode }

const DUREE = 680;
const COURBE = 'cubic-bezier(.7,0,.2,1)';
const MONTE = [{ transform: 'translateY(100vh)' }, { transform: 'none' }];

/**
 * La pile : la page quittée recule, deux bandes roses puis la nouvelle page montent par le bas.
 * L'ancienne page est une simple copie de ce qui était à l'écran : la nouvelle est réelle et utilisable tout de suite.
 */
export class TransitionPages extends Component<Props, object, HTMLElement | null> {
  private scene = createRef<HTMLDivElement>();
  private page = createRef<HTMLDivElement>();
  private enCours: Animation[] = [];

  /** Appelé juste avant que React remplace la page : dernier moment pour la copier. */
  override getSnapshotBeforeUpdate(avant: Props): HTMLElement | null {
    if (avant.cle === this.props.cle || !this.page.current) return null;
    this.finir();
    const copie = this.page.current.cloneNode(true) as HTMLElement;
    copie.querySelectorAll('video').forEach((v) => v.remove());
    copie.style.translate = `0 ${-scrollY}px`;
    return copie;
  }

  override componentDidUpdate(_avant: Props, _etat: object, copie: HTMLElement | null): void {
    if (!copie) return;
    const page = this.page.current!;
    // Le clavier et les lecteurs d'écran repartent du début de la nouvelle page.
    page.focus({ preventScroll: true });
    if (this.props.reduit) {
      this.suivre([page.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 })]);
      return;
    }
    this.pile(copie, page);
  }

  override componentWillUnmount(): void { this.finir(); }

  private pile(copie: HTMLElement, page: HTMLElement): void {
    const cadre = document.createElement('div');
    cadre.className = 'fixed inset-0 z-1 origin-[50%_40%] overflow-clip bg-blanc';
    cadre.append(copie);
    const bandes = ['bg-tendre', 'bg-ruban'].map((couleur) => {
      const bande = document.createElement('div');
      bande.className = `fixed inset-0 z-2 ${couleur}`;
      return bande;
    });
    this.scene.current!.replaceChildren(cadre, ...bandes);
    const o: KeyframeAnimationOptions = { duration: DUREE, easing: COURBE, fill: 'both' };
    this.suivre([
      cadre.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(7%) scale(.94)', opacity: 0.35 }], o),
      bandes[0]!.animate(MONTE, o),
      bandes[1]!.animate(MONTE, { ...o, delay: 80 }),
      page.animate(MONTE, { ...o, delay: 170 }),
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

  override render(): ReactNode {
    return (
      <div className="relative isolate">
        <div ref={this.scene} aria-hidden="true" inert />
        <div key={this.props.cle} ref={this.page} tabIndex={-1} className="relative z-3 bg-blanc pt-entete outline-none tablette:pt-entete-ordi">{this.props.children}</div>
      </div>
    );
  }
}
