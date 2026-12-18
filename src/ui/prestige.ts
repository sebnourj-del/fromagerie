import { AMELIORATIONS, EFFETS_ETOILES, type ConfigAmelioration, type IdAmelioration } from '../config/prestige.ts';
import { affinageVisible } from '../core/affinage.ts';
import { facteurEtoiles } from '../core/cave.ts';
import type { Etat } from '../core/etat.ts';
import type { IdRegion } from '../config/regions.ts';
import { acheterAmelioration, bonusParEtoile, caisseDeDepart, configRegion, coutAmelioration, etoilesDisponibles } from '../core/etoiles.ts';
import { Decimal, formater, formaterPrix } from '../core/nombres.ts';
import { etoilesPossibles, gainsPourEtoiles, vendreFromagerie } from '../core/prestige.ts';
import { IMAGES_VOLETS, VoletAffinage } from './affinage.ts';
import {
  activer, bouton, CAISSE, creer, creerBarre, creerFenetre, ecrire, ETIQUETTE, ETOILE, icone, LUNE, RUBAN, SOURIS,
} from './dom.ts';
import { feter } from './fete.ts';
import { ressentir } from './sensations.ts';

interface Liens {
  lireEtat: () => Etat;
  apresAction: () => void;
  annoncer: (message: string) => void;
  /** Appelé après la vente : la chaîne entière est à redessiner. */
  apresVente: () => void;
}

const IMAGES: Record<IdAmelioration, string> = {
  equipe: SOURIS, caisse: CAISSE, prix: ETIQUETTE, ventes: RUBAN, horsLigne: LUNE,
};

const pluriel = (n: Decimal) => `${formater(n)} étoile${n.gt(1) ? 's' : ''}`;
const bonus = (etoiles: Decimal, region: IdRegion) => `+${formater(etoiles.mul(bonusParEtoile(region) * 100))} %`;

function texteEffet(id: IdAmelioration, niveau: number): string {
  switch (id) {
    case 'equipe': return String(niveau);
    case 'caisse': return formater(caisseDeDepart(niveau));
    case 'prix': return `−${Math.round(100 * (1 - 1 / (1 + EFFETS_ETOILES.prix * niveau)))} %`;
    case 'ventes': return `+${Math.round(100 * EFFETS_ETOILES.ventes * niveau)} %`;
    case 'horsLigne': return `${EFFETS_ETOILES.horsLigneH[niveau]} h`;
  }
}

const DESCRIPTIONS: Record<IdAmelioration, string> = {
  equipe: 'Étapes avec un manager commun offert après une vente',
  caisse: 'Pièces en poche après une vente',
  prix: 'Prix des niveaux',
  ventes: 'Revenus, en plus du bonus des étoiles',
  horsLigne: 'Durée d’absence payée au maximum',
};

/** L'onglet Prestige : vendre la fromagerie contre des étoiles, puis les dépenser. */
export class EcranPrestige {
  readonly page = creer('section', 'page');
  private readonly liens: Liens;
  private readonly fenetre = creerFenetre();
  private readonly contenu = creer('div');
  private readonly total = creer('div', 'titre');
  private readonly bonusActuel = creer('div', 'bonus');
  private readonly offre = creer('div', 'titre');
  private readonly suite = creer('div', 'sous');
  private readonly barre = creerBarre();
  private readonly vendre = bouton('simple principal', () => this.demander(), 'Vendre');
  private readonly reserve = creer('p', 'aide');
  /** Vente d'une région, puis affinage de toutes : le second volet n'apparaît qu'en fin de partie. */
  private readonly volets = creer('div', 'volets');
  private readonly vente = creer('div');
  private readonly affinage: VoletAffinage;
  private readonly choix: { bouton: HTMLButtonElement; contenu: HTMLElement; alerte: (etat: Etat) => boolean }[] = [];
  private readonly articles: ((etat: Etat) => void)[] = [];

  constructor(liens: Liens) {
    this.liens = liens;
    this.page.setAttribute('aria-label', 'Prestige');
    this.affinage = new VoletAffinage(liens);
    this.ajouterVolet('Vente', IMAGES_VOLETS.vente, this.vente, (etat) => this.alerteVente(etat));
    this.ajouterVolet('Affinage', IMAGES_VOLETS.affinage, this.affinage.element, (etat) => this.affinage.alerte(etat));
    this.page.append(this.volets, this.vente, this.affinage.element);
    this.ouvrirVolet(this.vente);
    this.vente.append(
      creer('article', 'etape', creer('span', 'visage', icone(ETOILE)), creer('div', 'infos', this.total, this.bonusActuel)),
      creer('article', 'etape', creer('div', 'infos', this.offre, this.barre.element, this.suite), this.vendre),
      this.reserve,
      ...AMELIORATIONS.map((a) => this.creerArticle(a)),
    );
    this.fenetre.append(this.contenu);
  }

  private ajouterVolet(titre: string, image: string, contenu: HTMLElement, alerte: (etat: Etat) => boolean): void {
    const b = bouton('', () => {
      this.ouvrirVolet(contenu);
      this.actualiser(this.liens.lireEtat());
    }, icone(image), titre);
    this.volets.append(b);
    this.choix.push({ bouton: b, contenu, alerte });
  }

  private ouvrirVolet(contenu: HTMLElement): void {
    for (const volet of this.choix) {
      volet.contenu.hidden = volet.contenu !== contenu;
      volet.bouton.setAttribute('aria-pressed', String(volet.contenu === contenu));
    }
  }

  private creerArticle({ id, nom, max }: ConfigAmelioration): HTMLElement {
    const titre = creer('div', 'titre');
    const effet = creer('div', 'sous');
    const prix = creer('span', 'ligne cerne');
    const achat = bouton('achat prix-etoile', () => {
      if (!acheterAmelioration(this.liens.lireEtat(), id)) return;
      ressentir('recrue');
      this.liens.annoncer(`${nom} : niveau ${this.liens.lireEtat().ameliorations[id]} !`);
      this.liens.apresAction();
    }, icone(ETOILE), prix);
    this.articles.push((etat) => {
      const niveau = etat.ameliorations[id];
      const cout = coutAmelioration(etat, id);
      const suivant = niveau < max ? ` → ${texteEffet(id, niveau + 1)}` : ' (maximum)';
      ecrire(titre, `${nom} · niv. ${niveau}`);
      ecrire(effet, `${texteEffet(id, niveau)}${suivant}`);
      ecrire(prix, cout === null ? 'Max' : formater(new Decimal(cout)));
      activer(achat, cout !== null && etoilesDisponibles(etat).gte(cout));
    });
    return creer('article', 'etape', creer('span', 'visage', icone(IMAGES[id])), creer('div', 'infos', titre, creer('div', 'bonus', DESCRIPTIONS[id]), effet), achat);
  }

  // ---------- Vente ----------

  /** Montre ce qu'on gagne, garde et perd avant de confirmer. */
  private demander(): void {
    const etat = this.liens.lireEtat();
    const gagnees = etoilesPossibles(etat);
    if (gagnees.lte(0)) return;
    const liste = (...lignes: string[]) => creer('ul', '', ...lignes.map((l) => creer('li', '', l)));
    this.contenu.replaceChildren(
      creer('h2', '', 'Vendre la fromagerie ?'),
      creer('h3', 'gagne', 'Tu gagnes'),
      liste(`${pluriel(gagnees)} du terroir`, `Revenus d’ici ${bonus(etat.etoiles, etat.region)} → ${bonus(etat.etoiles.add(gagnees), etat.region)}, pour toujours`),
      creer('h3', '', 'Tu gardes'),
      liste('Tes étoiles et leurs améliorations', 'Tes lingots, tes boosts et tes objectifs',
        ...(Object.keys(etat.ailleurs).length > 0 ? ['Tes fromageries des autres régions'] : [])),
      creer('h3', 'perdu', 'Tu perds'),
      liste(`Tes ${formater(etat.pieces)} pièces`, 'Tous les niveaux et les ateliers ouverts', 'Tous les managers, même payés en lingots'),
      creer('div', 'choix',
        bouton('simple', () => this.fenetre.close(), 'Pas encore'),
        bouton('simple principal', () => this.conclure(), 'Vendre !')),
    );
    this.fenetre.showModal();
    this.fenetre.scrollTop = 0;
  }

  private conclure(): void {
    const gagnees = vendreFromagerie(this.liens.lireEtat());
    this.fenetre.close();
    if (gagnees.lte(0)) return;
    ressentir('fanfare');
    feter(60);
    this.liens.apresVente();
    this.liens.annoncer(`Vendu ! +${pluriel(gagnees)} du terroir`);
  }

  // ---------- Mise à jour ----------

  /** Vrai quand vendre doublerait les étoiles, ou qu'une amélioration est abordable. */
  alerte(etat: Etat): boolean {
    return this.alerteVente(etat) || (affinageVisible(etat) && this.affinage.alerte(etat));
  }

  private alerteVente(etat: Etat): boolean {
    const possibles = etoilesPossibles(etat);
    const reserve = etoilesDisponibles(etat);
    return (possibles.gt(0) && possibles.gte(etat.etoiles))
      || AMELIORATIONS.some(({ id }) => reserve.gte(coutAmelioration(etat, id) ?? Infinity));
  }

  actualiser(etat: Etat): void {
    if (this.page.hidden) return;
    const visible = affinageVisible(etat);
    if (this.volets.hidden === visible) this.volets.hidden = !visible;
    if (!visible) this.ouvrirVolet(this.vente);
    for (const { bouton: b, alerte } of this.choix) b.classList.toggle('alerte', visible && alerte(etat));
    if (this.vente.hidden) this.affinage.actualiser(etat);
    else this.actualiserVente(etat);
  }

  private actualiserVente(etat: Etat): void {
    const { region } = etat;
    const { k, nom } = configRegion(region);
    const auSeuil = new Decimal(Math.floor(k * facteurEtoiles(etat) + 1e-9));
    const possibles = etoilesPossibles(etat);
    const pret = possibles.gt(0);
    const but = gainsPourEtoiles(pret ? possibles.add(1) : auSeuil, etat);
    const depart = pret ? gainsPourEtoiles(possibles, etat) : new Decimal(0);
    ecrire(this.total, `${nom} : ${pluriel(etat.etoiles)}`);
    ecrire(this.bonusActuel, `Revenus d’ici ${bonus(etat.etoiles, region)}. Une étoile dépensée garde son bonus.`);
    ecrire(this.offre, pret ? `Vends maintenant : +${pluriel(possibles)}` : 'Vends ta fromagerie contre des étoiles');
    this.barre.remplir(etat.gainsPartie.sub(depart).div(but.sub(depart)).toNumber());
    ecrire(this.suite, `${pret ? 'Étoile suivante' : pluriel(auSeuil)} à ${formaterPrix(but)} gagnés (${formater(etat.gainsPartie)})`);
    activer(this.vendre, pret);
    ecrire(this.reserve, `À dépenser : ${pluriel(etoilesDisponibles(etat))}`);
    for (const maj of this.articles) maj(etat);
  }
}
