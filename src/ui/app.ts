import { ATELIERS } from '../config/ateliers.ts';
import { TRANSPORT, VENTE } from '../config/navettes.ts';
import { acheter, coutProchainAtelier, debloquerAtelier, offre, toucher, type Cible, type ModeAchat } from '../core/actions.ts';
import type { Etat } from '../core/etat.ts';
import { capacite, debits, productionAtelier, type Debits, type NomEtape } from '../core/formules.ts';
import { formater, formaterDuree, formaterPrix, type Decimal } from '../core/nombres.ts';
import type { Evenement } from '../core/tick.ts';
import { activer, bouton, creer, ecrire, ENGRENAGE, icone, PIECE } from './dom.ts';
import { Scene, type Envol } from './scenes.ts';

const MODES: readonly ModeAchat[] = [1, 10, 100, 'max'];
const ETAPES: readonly [NomEtape, string][] = [['ateliers', 'Ateliers'], ['transport', 'Transport'], ['vente', 'Vente']];
const DUREE_ENVOL = 1.6;

interface Liens {
  lireEtat: () => Etat;
  sauver: () => void;
  ouvrirReglages: () => void;
}

interface BoutonAchat {
  element: HTMLButtonElement;
  action: HTMLElement;
  prix: HTMLElement;
}

interface Rangee {
  racine: HTMLElement;
  scene: Scene;
  visible: boolean;
}

function creerBoutonAchat(auClic: () => void): BoutonAchat {
  const action = creer('span', 'ligne cerne');
  const prix = creer('span', 'ligne cerne');
  return { element: bouton('achat', auClic, action, prix), action, prix };
}

/** Toute la page de jeu. Le DOM est créé une fois, puis seuls les textes changent. */
export class App {
  private readonly liens: Liens;
  private mode: ModeAchat = 1;
  private temps = 0;
  private envols: Envol[] = [];
  private readonly pieces = creer('div', 'pieces cerne');
  private readonly revenu = creer('div', 'revenu');
  private readonly chaine = creer('main', 'chaine');
  private readonly message = creer('div', 'message');
  private readonly cases = new Map<NomEtape, { racine: HTMLElement; valeur: HTMLElement }>();
  private minuterie = 0;
  private rangees: Rangee[] = [];
  /** Une fonction par morceau de la chaîne, appelée à chaque mise à jour des textes. */
  private miseAJour: ((etat: Etat, d: Debits) => void)[] = [];
  private nombreAteliers = 0;
  private readonly observateur: IntersectionObserver;

  constructor(racine: HTMLElement, liens: Liens) {
    this.liens = liens;
    this.observateur = new IntersectionObserver((entrees) => {
      for (const entree of entrees) {
        const rangee = this.rangees.find((r) => r.racine === entree.target);
        if (rangee) rangee.visible = entree.isIntersecting;
      }
    }, { root: this.chaine });
    this.message.setAttribute('role', 'status');
    racine.append(this.creerHaut(), this.creerDebits(), this.chaine, this.creerBas(), this.message);
    this.reconstruire();
  }

  // ---------- Construction ----------

  private creerHaut(): HTMLElement {
    const reglages = bouton('carre', this.liens.ouvrirReglages, icone(ENGRENAGE));
    reglages.setAttribute('aria-label', 'Réglages');
    return creer('header', 'haut', icone(PIECE), creer('div', 'sommes', this.pieces, this.revenu), reglages);
  }

  private creerDebits(): HTMLElement {
    const barre = creer('section', 'debits');
    barre.setAttribute('aria-label', 'Débit de chaque étape');
    for (const [nom, titre] of ETAPES) {
      const valeur = creer('b');
      const racine = creer('div', 'debit', titre, valeur);
      this.cases.set(nom, { racine, valeur });
      barre.append(racine);
    }
    return barre;
  }

  private creerBas(): HTMLElement {
    const boutons = MODES.map((mode) => {
      const b = bouton('', () => {
        this.mode = mode;
        boutons.forEach((autre) => autre.setAttribute('aria-pressed', String(autre === b)));
        this.actualiser();
      }, mode === 'max' ? 'MAX' : `×${mode}`);
      b.setAttribute('aria-pressed', String(mode === this.mode));
      return b;
    });
    const barre = creer('nav', 'bas', ...boutons);
    barre.setAttribute('aria-label', 'Nombre de niveaux à acheter');
    return barre;
  }

  /** Recrée la chaîne : au départ, après un import, et quand un atelier s'ouvre. */
  reconstruire(): void {
    const etat = this.liens.lireEtat();
    this.observateur.disconnect();
    this.rangees = [];
    this.miseAJour = [];
    this.nombreAteliers = etat.ateliers.length;
    const elements = [this.creerSurface()];
    etat.ateliers.forEach((_, i) => elements.push(this.creerAtelier(i)));
    elements.push(this.creerProchain(etat));
    this.chaine.replaceChildren(...elements);
    this.rangees.forEach((r) => this.observateur.observe(r.racine));
    this.actualiser();
  }

  private creerRangee(classe: string, index: number, cibleTouchee: Cible, contenu: HTMLElement): HTMLElement {
    const scene = new Scene(index);
    scene.canvas.addEventListener('click', () => toucher(this.liens.lireEtat(), cibleTouchee));
    const racine = creer('section', classe, scene.canvas, contenu);
    this.rangees.push({ racine, scene, visible: true });
    return racine;
  }

  private creerSurface(): HTMLElement {
    const cartes = creer('div', 'cartes', this.creerCarte('transport'), this.creerCarte('vente'));
    return this.creerRangee('rangee surface', -1, 'vente', cartes);
  }

  private creerCarte(cible: 'transport' | 'vente'): HTMLElement {
    const config = cible === 'transport' ? TRANSPORT : VENTE;
    const sous = creer('div', 'sous');
    const achat = creerBoutonAchat(() => this.acheter(cible, carte));
    const carte = creer('div', 'carte', creer('div', 'titre', config.nom), sous, achat.element);
    this.miseAJour.push((etat, d) => {
      const { niveau } = etat[cible];
      ecrire(sous, `Niv. ${niveau} · porte ${formater(capacite(config, niveau))}`);
      carte.classList.toggle('goulot', d.goulot === cible);
      this.actualiserAchat(achat, etat, cible, d);
    });
    return carte;
  }

  private creerAtelier(index: number): HTMLElement {
    const config = ATELIERS[index]!;
    const detail = creer('div', 'detail');
    const achat = creerBoutonAchat(() => this.acheter(index, achat.element));
    const infos = creer('div', 'infos', creer('div', 'nom cerne', config.nom), detail);
    this.miseAJour.push((etat, d) => {
      const { niveau } = etat.ateliers[index]!;
      ecrire(detail, `Niv. ${niveau} · ${formater(productionAtelier(config, niveau))}/s`);
      this.actualiserAchat(achat, etat, index, d);
    });
    return this.creerRangee('rangee', index, index, creer('div', 'bande', infos, achat.element));
  }

  private creerProchain(etat: Etat): HTMLElement {
    const config = ATELIERS[etat.ateliers.length];
    if (!config) return creer('div', 'fin', 'Tous les ateliers sont ouverts. D’autres caves arrivent bientôt !');
    const achat = creerBoutonAchat(() => this.ouvrirAtelier());
    ecrire(achat.action, 'Ouvrir');
    this.miseAJour.push((courant, d) => {
      const cout = coutProchainAtelier(courant);
      if (cout) this.actualiserPrix(achat, cout, cout.lte(courant.pieces), courant, d);
    });
    return creer('section', 'ferme', creer('div', 'nom cerne', config.nom), achat.element);
  }

  // ---------- Actions ----------

  private acheter(cible: Cible, aAnimer: HTMLElement): void {
    if (!acheter(this.liens.lireEtat(), cible, this.mode)) return;
    aAnimer.classList.remove('achete');
    void aAnimer.offsetWidth; // relance l'animation
    aAnimer.classList.add('achete');
    this.liens.sauver();
    this.actualiser();
  }

  private ouvrirAtelier(): void {
    if (!debloquerAtelier(this.liens.lireEtat())) return;
    this.liens.sauver();
    this.reconstruire();
    this.annoncer(`Nouvel atelier : ${ATELIERS[this.nombreAteliers - 1]!.nom} !`);
  }

  annoncer(texte: string): void {
    ecrire(this.message, texte);
    this.message.classList.add('visible');
    clearTimeout(this.minuterie);
    this.minuterie = window.setTimeout(() => this.message.classList.remove('visible'), 3500);
  }

  // ---------- Mise à jour ----------

  private actualiserAchat(achat: BoutonAchat, etat: Etat, cible: Cible, d: Debits): void {
    const { quantite, cout, possible } = offre(etat, cible, this.mode);
    ecrire(achat.action, `+${quantite} niv.`);
    this.actualiserPrix(achat, cout, possible, etat, d);
  }

  /** Affiche le prix, ou le temps d'attente quand il manque des pièces. */
  private actualiserPrix(achat: BoutonAchat, cout: Decimal, possible: boolean, etat: Etat, d: Debits): void {
    const attente = cout.sub(etat.pieces).div(d.revenu).toNumber();
    const suite = possible ? '' : ` · ${formaterDuree(attente)}`;
    ecrire(achat.prix, formaterPrix(cout) + suite);
    activer(achat.element, possible);
  }

  actualiser(): void {
    const etat = this.liens.lireEtat();
    const d = debits(etat);
    ecrire(this.pieces, formater(etat.pieces));
    ecrire(this.revenu, `+${formater(d.revenu)} par seconde`);
    for (const [nom, { racine, valeur }] of this.cases) {
      ecrire(valeur, `${formater(d[nom])}/s`);
      racine.classList.toggle('goulot', d.goulot === nom);
    }
    for (const mettreAJour of this.miseAJour) mettreAJour(etat, d);
  }

  recevoir(evenements: Evenement[]): void {
    for (const { montant } of evenements) this.envols.push({ texte: `+${formater(montant)}`, age: 0 });
    if (this.envols.length > 4) this.envols = this.envols.slice(-4);
  }

  /** Redessine seulement les rangées visibles à l'écran. */
  dessiner(dt: number): void {
    this.temps += dt;
    for (const envol of this.envols) envol.age += dt;
    this.envols = this.envols.filter((e) => e.age < DUREE_ENVOL);
    const etat = this.liens.lireEtat();
    const largeur = this.chaine.clientWidth;
    for (const { scene, visible } of this.rangees) {
      if (visible) scene.dessiner(etat, largeur, this.temps, this.envols);
    }
  }
}
