import { ATELIERS } from '../config/ateliers.ts';
import { BOOSTS } from '../config/boosts.ts';
import { COLLECTION } from '../config/collection.ts';
import { TRANSPORT, VENTE } from '../config/navettes.ts';
import { acheter, coutProchainAtelier, debloquerAtelier, offre, toucher, type ModeAchat } from '../core/actions.ts';
import { boostConseille } from '../core/boosts.ts';
import { etapeDe, toutesLesCibles, type Cible, type Etat } from '../core/etat.ts';
import { debits, productionAtelier, type Debits, type NomEtape } from '../core/formules.ts';
import { effets, estAutomatique, metierDe } from '../core/managers.ts';
import { formater, formaterDuree, formaterPrix, Decimal } from '../core/nombres.ts';
import { bonusDuPalier, paliersFranchis, prochainPalier } from '../core/paliers.ts';
import { passerTutoriel } from '../core/tutoriel.ts';
import { configRegion } from '../core/etoiles.ts';
import { carteOuverte } from '../core/regions.ts';
import type { Evenement } from '../core/tick.ts';
import { EcranBoutique } from './boutique.ts';
import { EcranCarte, EMBLEMES } from './carte.ts';
import {
  activer, bouton, CIBLE, creer, creerBarre, CUVE, ecrire, ENGRENAGE, ETOILE, icone, LINGOT, PANIER, PIECE, SOURIS,
} from './dom.ts';
import { EcranManagers, nomEtape } from './managers.ts';
import { EcranObjectifs } from './objectifs.ts';
import { textePalier } from './portraits.ts';
import { EcranPrestige } from './prestige.ts';
import { PUITS } from './decors.ts';
import { Glissement } from './mouvement.ts';
import { Scene, type Envol } from './scenes.ts';
import { feter } from './fete.ts';
import { creerRegle } from './regle.ts';
import { ressentir } from './sensations.ts';
import { Tutoriel } from './tutoriel.ts';

const MODES: readonly ModeAchat[] = [1, 10, 100, 'max'];
const ETAPES: readonly [NomEtape, string][] = [['ateliers', 'Ateliers'], ['transport', 'Transport'], ['vente', 'Vente']];
const DUREE_ENVOL = 1.6;
/** Les « ! » des onglets sont recalculés une fois toutes les 5 mises à jour, soit deux fois par seconde. */
const PAS_ALERTES = 5;
/** Un étage est préparé un peu avant d'entrer dans l'écran. */
const MARGE_ETAGES = '140px 0px';
/** Au-dessus de cette durée moyenne par image, le téléphone peine : on dessine moins souvent ce qui bouge peu. */
const IMAGE_LENTE_S = 0.021;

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

type MiseAJour = (etat: Etat, d: Debits) => void;

interface Rangee {
  racine: HTMLElement;
  scene: Scene;
  visible: boolean;
  /** Met à jour les textes de la rangée. */
  actualiser: MiseAJour[];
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
  private dureeImage = 0;
  private glissement: Glissement;
  private envols: Envol[] = [];
  private readonly pieces = creer('div', 'pieces cerne');
  private readonly revenu = creer('div', 'revenu');
  private readonly chaine = creer('main', 'chaine');
  private readonly production = creer('div', 'production');
  private readonly managers: EcranManagers;
  private readonly objectifs: EcranObjectifs;
  private readonly boutique: EcranBoutique;
  private readonly prestige: EcranPrestige;
  private readonly carte: EcranCarte;
  private readonly piece = icone(PIECE);
  /** Remplace la pièce du bandeau dès que la carte est ouverte. */
  private readonly boutonCarte = bouton('bouton-carte', () => this.ouvrirOnglet(this.carte.page));
  private readonly lingots = creer('span');
  private readonly bourse = bouton('bourse', () => this.ouvrirOnglet(this.boutique.page));
  private readonly boost = creer('span', 'pastille');
  /** Onglet → sa page, et quand y montrer un « ! ». */
  private readonly onglets: { bouton: HTMLButtonElement; page: HTMLElement; alerte: (etat: Etat) => boolean }[] = [];
  private readonly message = creer('div', 'message');
  private readonly tutoriel = new Tutoriel(() => {
    passerTutoriel(this.liens.lireEtat());
    this.apresAction();
  });
  private readonly cases = new Map<NomEtape, { racine: HTMLElement; valeur: HTMLElement }>();
  private minuterie = 0;
  private rangees: Rangee[] = [];
  /** Textes du prochain atelier à ouvrir, sous la dernière rangée. */
  private prochain: MiseAJour | null = null;
  private compteur = 0;
  private nombreAteliers = 0;
  private readonly observateur: IntersectionObserver;

  constructor(racine: HTMLElement, liens: Liens) {
    this.liens = liens;
    this.glissement = new Glissement(liens.lireEtat());
    this.observateur = new IntersectionObserver((entrees) => {
      for (const entree of entrees) {
        const rangee = this.rangees.find((r) => r.racine === entree.target);
        if (rangee) this.montrerRangee(rangee, entree.isIntersecting);
      }
    }, { root: this.chaine, rootMargin: MARGE_ETAGES });
    const communs = {
      lireEtat: liens.lireEtat,
      apresAction: () => this.apresAction(),
      annoncer: (message: string) => this.annoncer(message),
    };
    this.managers = new EcranManagers(communs);
    this.objectifs = new EcranObjectifs(communs);
    this.prestige = new EcranPrestige({ ...communs, apresVente: () => this.apresVente() });
    this.boutique = new EcranBoutique({ ...communs, voirManagers: () => this.ouvrirOnglet(this.managers.page) });
    this.carte = new EcranCarte({ ...communs, apresVoyage: () => this.montrerRegion() });
    this.boutonCarte.setAttribute('aria-label', 'Carte des régions');
    this.message.setAttribute('role', 'status');
    this.message.popover = 'manual';
    this.production.append(this.chaine, this.tutoriel.element, this.creerQuantites());
    racine.append(
      this.creerHaut(), this.creerDebits(), this.production, this.managers.page, this.objectifs.page,
      this.prestige.page, this.boutique.page, this.carte.page,
      this.creerOnglets(), this.message,
    );
    this.reconstruire();
    this.ouvrirOnglet(carteOuverte(liens.lireEtat()) ? this.carte.page : this.production);
  }

  // ---------- Construction ----------

  private creerHaut(): HTMLElement {
    const reglages = bouton('carre', this.liens.ouvrirReglages, icone(ENGRENAGE));
    reglages.setAttribute('aria-label', 'Réglages');
    this.bourse.append(icone(LINGOT), this.lingots);
    this.bourse.setAttribute('aria-label', 'Lingots, ouvrir la boutique');
    const ligne = creer('div', 'ligne-revenu', this.revenu, this.boost);
    return creer('header', 'haut', this.piece, this.boutonCarte, creer('div', 'sommes', this.pieces, ligne), this.bourse, reglages);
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

  private creerOnglets(): HTMLElement {
    const ajouter = (titre: string, image: string, page: HTMLElement, alerte: (etat: Etat) => boolean) =>
      this.onglets.push({ bouton: bouton('', () => this.ouvrirOnglet(page), icone(image), titre), page, alerte });
    ajouter('Production', CUVE, this.production, () => false);
    ajouter('Managers', SOURIS, this.managers.page, (etat) => this.managers.aRecruter(etat));
    ajouter('Objectifs', CIBLE, this.objectifs.page, (etat) => this.objectifs.alerte(etat));
    ajouter('Prestige', ETOILE, this.prestige.page, (etat) => this.prestige.alerte(etat));
    ajouter('Boutique', PANIER, this.boutique.page, (etat) => this.boutique.alerte(etat));
    const barre = creer('nav', 'onglets', ...this.onglets.map((o) => o.bouton));
    barre.setAttribute('aria-label', 'Onglets');
    return barre;
  }

  private ouvrirOnglet(page: HTMLElement): void {
    this.carte.page.hidden = page !== this.carte.page;
    for (const onglet of this.onglets) {
      onglet.page.hidden = onglet.page !== page;
      onglet.bouton.setAttribute('aria-pressed', String(onglet.page === page));
    }
    this.actualiser();
    if (page === this.carte.page) this.carte.centrer();
  }

  private creerQuantites(): HTMLElement {
    const boutons = MODES.map((mode) => {
      const b = bouton('', () => {
        this.mode = mode;
        boutons.forEach((autre) => autre.setAttribute('aria-pressed', String(autre === b)));
        this.actualiser();
      }, mode === 'max' ? 'MAX' : `×${mode}`);
      b.setAttribute('aria-pressed', String(mode === this.mode));
      return b;
    });
    const barre = creer('div', 'quantites', ...boutons);
    barre.setAttribute('role', 'group');
    barre.setAttribute('aria-label', 'Nombre de niveaux à acheter');
    return barre;
  }

  /** Recrée la chaîne : au départ, après un import ou un voyage, et quand un atelier s'ouvre. */
  reconstruire(): void {
    const etat = this.liens.lireEtat();
    this.observateur.disconnect();
    for (const { scene } of this.rangees) scene.liberer();
    this.rangees = [];
    this.prochain = null;
    this.nombreAteliers = etat.ateliers.length;
    this.glissement = new Glissement(etat);
    this.boutonCarte.replaceChildren(icone(EMBLEMES[etat.region]));
    const elements = [this.creerSurface()];
    etat.ateliers.forEach((_, i) => elements.push(this.creerAtelier(i)));
    elements.push(this.creerProchain(etat));
    this.chaine.replaceChildren(...elements);
    this.rangees.forEach((r) => this.observateur.observe(r.racine));
    this.managers.reconstruire();
    this.actualiser();
  }

  /** Hors de l'écran, un étage ne coûte plus rien : ni calcul, ni image en mémoire. */
  private montrerRangee(rangee: Rangee, visible: boolean): void {
    rangee.visible = visible;
    if (visible) {
      const etat = this.liens.lireEtat();
      const d = debits(etat);
      for (const maj of rangee.actualiser) maj(etat, d);
    } else if (!this.production.hidden) rangee.scene.liberer();
  }

  private creerRangee(classe: string, index: number, cibleTouchee: Cible, contenu: HTMLElement, actualiser: MiseAJour[]): HTMLElement {
    const scene = new Scene(index, this.liens.lireEtat().region);
    scene.canvas.addEventListener('click', (e) => this.toucherEtape(e.offsetX < PUITS ? 'transport' : cibleTouchee));
    const racine = creer('section', classe, scene.canvas, contenu);
    this.rangees.push({ racine, scene, visible: false, actualiser });
    return racine;
  }

  private creerSurface(): HTMLElement {
    const majs: MiseAJour[] = [];
    const cartes = creer('div', 'cartes', this.creerCarte('transport', majs), this.creerCarte('vente', majs));
    const regle = creerRegle({ lireEtat: this.liens.lireEtat, apresAction: () => this.apresAction(), annoncer: (m) => this.annoncer(m) });
    majs.push((etat) => regle.actualiser(etat));
    const surface = this.creerRangee('rangee surface', -1, 'vente', cartes, majs);
    surface.append(regle.element);
    return surface;
  }

  private creerCarte(cible: 'transport' | 'vente', majs: MiseAJour[]): HTMLElement {
    const config = cible === 'transport' ? TRANSPORT : VENTE;
    const sous = creer('div', 'sous');
    const achat = creerBoutonAchat(() => this.acheter(cible, carte));
    const poste = this.managers.creerPoste(cible);
    const palier = this.creerPalier(cible);
    const carte = creer('div', 'carte',
      creer('div', 'entete', poste.element, creer('div', 'infos', creer('div', 'titre', config.nom), sous)), palier.element, achat.element);
    majs.push((etat, d) => {
      poste.actualiser(etat);
      palier.actualiser(etat, sous);
      carte.classList.toggle('goulot', d.goulot === cible);
      this.actualiserAchat(achat, etat, cible, d);
    });
    return carte;
  }

  /** Barre vers le prochain palier, et texte « Niv. 32 / 50 ». */
  private creerPalier(cible: Cible): { element: HTMLElement; actualiser: (etat: Etat, texte: HTMLElement) => void } {
    const barre = creerBarre();
    const actualiser = (etat: Etat, texte: HTMLElement) => {
      const { niveau } = etapeDe(etat, cible);
      const palier = prochainPalier(metierDe(cible), niveau);
      ecrire(texte, `Niv. ${niveau} / ${palier.niveau}`);
      barre.remplir(palier.avance);
    };
    return { element: barre.element, actualiser };
  }

  private creerAtelier(index: number): HTMLElement {
    const config = ATELIERS[index]!;
    const niveau = creer('div', 'detail');
    const debit = creer('div', 'detail');
    const poste = this.managers.creerPoste(index);
    const achat = creerBoutonAchat(() => this.acheter(index, achat.element));
    const palier = this.creerPalier(index);
    const infos = creer('div', 'infos', niveau, palier.element, debit);
    const maj: MiseAJour = (etat, d) => {
      const atelier = etat.ateliers[index]!;
      const { production, cadence } = effets(etat, index);
      poste.actualiser(etat);
      palier.actualiser(etat, niveau);
      ecrire(debit, `${formater(productionAtelier(config, atelier.niveau, production * cadence))}/s`);
      this.actualiserAchat(achat, etat, index, d);
    };
    const rangee = this.creerRangee('rangee', index, index, creer('div', 'bande', poste.element, infos, achat.element), [maj]);
    rangee.append(creer('div', 'pancarte', config.nom));
    return rangee;
  }

  private creerProchain(etat: Etat): HTMLElement {
    const config = ATELIERS[etat.ateliers.length];
    if (!config) return creer('div', 'fin', 'Tous les ateliers sont ouverts. Il y a du fromage jusqu’au plafond !');
    const achat = creerBoutonAchat(() => this.ouvrirAtelier());
    ecrire(achat.action, 'Ouvrir');
    this.prochain = (courant, d) => {
      const cout = coutProchainAtelier(courant);
      if (cout) this.actualiserPrix(achat, cout, cout.lte(courant.pieces), courant, d);
    };
    return creer('section', 'ferme', creer('div', 'nom cerne', config.nom), achat.element);
  }

  // ---------- Actions ----------

  private toucherEtape(cible: Cible): void {
    const etat = this.liens.lireEtat();
    const etape = etapeDe(etat, cible);
    if (estAutomatique(etape) || etape.enMarche) return;
    toucher(etat, cible);
    ressentir('touche');
  }

  private acheter(cible: Cible, aAnimer: HTMLElement): void {
    const etat = this.liens.lireEtat();
    const avant = paliersFranchis(etapeDe(etat, cible).niveau);
    if (!acheter(etat, cible, this.mode)) return;
    const apres = paliersFranchis(etapeDe(etat, cible).niveau);
    if (apres > avant) {
      const bonus = Array.from({ length: apres - avant }, (_, i) => textePalier(bonusDuPalier(metierDe(cible), avant + i)));
      this.annoncer(`${nomEtape(cible)} : palier ! ${bonus.join(' + ')}`);
    }
    ressentir(apres > avant ? 'palier' : 'achat');
    aAnimer.classList.remove('achete');
    void aAnimer.offsetWidth; // relance l'animation
    aAnimer.classList.add('achete');
    this.apresAction();
  }

  private apresAction(): void {
    this.liens.sauver();
    this.actualiser();
  }

  /** Après une vente ou un voyage : montre la fromagerie depuis le haut. */
  private montrerRegion(): void {
    this.envols = [];
    this.liens.sauver();
    this.reconstruire();
    this.ouvrirOnglet(this.production);
    this.chaine.scrollTop = 0;
  }

  /** La première vente ouvre la carte. */
  private apresVente(): void {
    this.montrerRegion();
    if (this.liens.lireEtat().prestiges === 1) this.ouvrirOnglet(this.carte.page);
  }

  private ouvrirAtelier(): void {
    if (!debloquerAtelier(this.liens.lireEtat())) return;
    this.liens.sauver();
    this.reconstruire();
    ressentir('ouverture');
    feter();
    this.annoncer(`Nouvel atelier : ${ATELIERS[this.nombreAteliers - 1]!.nom} !`);
  }

  annoncer(texte: string): void {
    ecrire(this.message, texte);
    // Le popover passe au-dessus des fenêtres ouvertes.
    this.message.hidePopover();
    this.message.showPopover();
    clearTimeout(this.minuterie);
    this.minuterie = window.setTimeout(() => this.message.hidePopover(), 3500);
  }

  // ---------- Mise à jour ----------

  private actualiserAchat(achat: BoutonAchat, etat: Etat, cible: Cible, d: Debits): void {
    const { quantite, cout, possible } = offre(etat, cible, this.mode);
    ecrire(achat.action, `+${quantite} niv.`);
    this.actualiserPrix(achat, cout, possible, etat, d);
  }

  /** Affiche le prix, ou le temps d'attente quand il manque des pièces. */
  private actualiserPrix(achat: BoutonAchat, cout: Decimal, possible: boolean, etat: Etat, d: Debits): void {
    const suite = possible ? '' : ` · ${formaterDuree(cout.sub(etat.pieces).div(d.revenu).toNumber())}`;
    ecrire(achat.prix, formaterPrix(cout) + suite);
    activer(achat.element, possible);
  }

  /** Après une action : tout est recalculé, alertes comprises. */
  actualiser(): void {
    this.compteur = 0;
    this.rafraichir();
  }

  /** Les « ! » des onglets et le bouton de la carte. */
  private actualiserAlertes(etat: Etat): void {
    for (const { bouton: b, alerte } of this.onglets) b.classList.toggle('alerte', alerte(etat));
    this.bourse.classList.toggle('alerte', boostConseille(etat));
    const carte = carteOuverte(etat);
    this.piece.toggleAttribute('hidden', carte);
    this.boutonCarte.hidden = !carte;
    this.boutonCarte.classList.toggle('alerte', carte && this.carte.alerte(etat));
  }

  /** Mise à jour courante, dix fois par seconde : seulement ce qui se voit. */
  rafraichir(): void {
    const etat = this.liens.lireEtat();
    const d = debits(etat);
    if (this.compteur++ % PAS_ALERTES === 0) this.actualiserAlertes(etat);
    ecrire(this.pieces, formater(etat.pieces));
    const toutAutomatique = toutesLesCibles(etat).every((cible) => estAutomatique(etapeDe(etat, cible)));
    const { revenu } = toutAutomatique ? d : debits(etat, { seulementAuto: true });
    ecrire(this.revenu, revenu.gt(0) ? `+${formater(revenu)}/s` : 'Touche les étapes !');
    ecrire(this.lingots, formater(new Decimal(etat.lingots)));
    this.boost.hidden = etat.boost <= 0;
    ecrire(this.boost, `×${BOOSTS.facteur} ${formaterDuree(etat.boost)}`);
    this.managers.actualiser(etat, d);
    this.objectifs.actualiser(etat);
    this.boutique.actualiser(etat);
    this.prestige.actualiser(etat);
    this.carte.actualiser(etat);
    for (const [nom, { racine, valeur }] of this.cases) {
      ecrire(valeur, `${formater(d[nom])}/s`);
      racine.classList.toggle('goulot', d.goulot === nom);
    }
    if (this.production.hidden) return;
    for (const { visible, actualiser } of this.rangees) if (visible) for (const maj of actualiser) maj(etat, d);
    this.prochain?.(etat, d);
    this.tutoriel.actualiser(etat, () => this.rangees.map((r) => r.racine));
  }

  /** Appelé après chaque calcul du jeu. */
  recevoir(evenements: Evenement[]): void {
    this.glissement.noter(this.liens.lireEtat());
    if (evenements.length === 0) return;
    const ventes = evenements.filter((e) => e.type === 'vente');
    const etiquettes = evenements.filter((e) => e.type === 'etiquette').map((e) => e.atelier);
    // Une vente automatique reste silencieuse : le son lasserait vite.
    if (ventes.length > 0 && !estAutomatique(this.liens.lireEtat().vente)) ressentir('piece');
    for (const { montant } of ventes) this.envols.push({ texte: `+${formater(montant)}`, age: 0 });
    if (this.envols.length > 4) this.envols = this.envols.slice(-4);
    if (etiquettes.length > 0) this.montrerEtiquettes(etiquettes);
  }

  /** Nouvelles étiquettes de la collection. Plusieurs d'un coup : par exemple après une mise à jour du jeu. */
  private montrerEtiquettes(ateliers: number[]): void {
    const { nom } = configRegion(this.liens.lireEtat().region);
    const bonus = Math.round(100 * COLLECTION.bonusParEtiquette * ateliers.length);
    for (const atelier of ateliers) this.objectifs.signalerEtiquette(atelier);
    this.annoncer(ateliers.length === 1
      ? `Nouvelle étiquette : ${ATELIERS[ateliers[0]!]!.nom}, ${nom} (+${bonus}\u00a0% de revenus)`
      : `${ateliers.length} nouvelles étiquettes, ${nom} (+${bonus}\u00a0% de revenus)`);
    ressentir('recrue');
    this.apresAction();
  }

  /** Redessine seulement les rangées visibles à l'écran. `part` : avancement vers le prochain calcul du jeu, de 0 à 1. */
  dessiner(dt: number, part: number): void {
    this.temps += dt;
    this.dureeImage += (dt - this.dureeImage) * 0.05;
    for (const envol of this.envols) envol.age += dt;
    this.envols = this.envols.filter((e) => e.age < DUREE_ENVOL);
    const etat = this.liens.lireEtat();
    const largeur = this.chaine.clientWidth;
    if (largeur === 0) return;
    const mouvement = this.glissement.a(part);
    const econome = this.dureeImage > IMAGE_LENTE_S;
    const haut = this.chaine.scrollTop;
    const bas = haut + this.chaine.clientHeight;
    for (const { scene, visible } of this.rangees) {
      if (visible && scene.bas > haut && scene.haut < bas) scene.dessiner(etat, mouvement, largeur, this.temps, this.envols, econome);
      else if (visible) scene.preparer(largeur);
    }
  }
}
