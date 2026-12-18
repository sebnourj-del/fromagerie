import { OBJECTIFS_ACTIFS, type Objectif } from '../config/objectifs.ts';
import type { Etat } from '../core/etat.ts';
import { Decimal, formater } from '../core/nombres.ts';
import { estAtteint, objectif, progres, recupererObjectif } from '../core/objectifs.ts';
import { activer, bouton, creer, creerBarre, ecrire, icone, LINGOT } from './dom.ts';
import { ressentir } from './sensations.ts';
import { nomEtape } from './managers.ts';

interface Liens {
  lireEtat: () => Etat;
  apresAction: () => void;
  annoncer: (message: string) => void;
}

function texteObjectif(but: Objectif): string {
  const valeur = formater(new Decimal(but.valeur));
  switch (but.type) {
    case 'niveau': return `${nomEtape(but.cible)} : atteins le niveau ${but.valeur}`;
    case 'ateliers': return `Ouvre ${but.valeur} ateliers`;
    case 'gains': return `Gagne ${valeur} pièces dans cette partie`;
    case 'prestiges': return but.valeur === 1 ? 'Vends ta fromagerie une première fois' : `Vends ta fromagerie ${but.valeur} fois en tout`;
    case 'regions': return `Installe-toi dans ${but.valeur} régions`;
    case 'recrutements': return but.valeur === 1 ? 'Recrute ton premier manager' : `Recrute ${but.valeur} managers (doubles compris)`;
    case 'capacites': return but.valeur === 1 ? 'Lance la capacité d’un manager' : `Lance ${but.valeur} capacités de managers`;
  }
}

/** L'onglet Objectifs : trois cartes fixes, dont seul le contenu change. */
export class EcranObjectifs {
  readonly page = creer('section', 'page');
  private readonly liens: Liens;
  private readonly cartes: ((etat: Etat) => void)[] = [];

  constructor(liens: Liens) {
    this.liens = liens;
    this.page.setAttribute('aria-label', 'Objectifs');
    this.page.append(
      creer('p', 'aide', 'Chaque objectif rapporte des lingots, à dépenser dans la boutique. Un nouveau le remplace aussitôt.'),
      ...Array.from({ length: OBJECTIFS_ACTIFS }, (_, place) => this.creerCarte(place)),
    );
  }

  private creerCarte(place: number): HTMLElement {
    const titre = creer('div', 'titre');
    const barre = creerBarre();
    const compte = creer('div', 'sous');
    const gain = creer('span', 'ligne cerne');
    const achat = bouton('achat prix-lingot', () => this.recuperer(place), icone(LINGOT), gain);
    this.cartes.push((etat) => {
      const numero = etat.objectifs[place]!;
      const but = objectif(numero);
      const fait = Math.min(but.valeur, progres(etat, but));
      const atteint = estAtteint(etat, numero);
      ecrire(titre, texteObjectif(but));
      barre.remplir(fait / but.valeur);
      ecrire(compte, atteint ? 'Réussi !' : `${formater(new Decimal(fait))} / ${formater(new Decimal(but.valeur))}`);
      ecrire(gain, `+${but.lingots}`);
      achat.setAttribute('aria-label', `Récupérer ${but.lingots} lingots`);
      activer(achat, atteint);
    });
    return creer('article', 'etape', creer('div', 'infos', titre, barre.element, compte), achat);
  }

  private recuperer(place: number): void {
    const lingots = recupererObjectif(this.liens.lireEtat(), place);
    if (lingots === 0) return;
    ressentir('lingots');
    this.liens.annoncer(`+${lingots} lingots !`);
    this.liens.apresAction();
  }

  aRecuperer(etat: Etat): boolean {
    return etat.objectifs.some((numero) => estAtteint(etat, numero));
  }

  actualiser(etat: Etat): void {
    if (!this.page.hidden) for (const maj of this.cartes) maj(etat);
  }
}
