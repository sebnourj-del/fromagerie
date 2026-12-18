import { AFFINAGE, CAVE, EFFETS_CAVE, type ConfigCave, type IdCave } from '../config/affinage.ts';
import { affiner, etoilesPourMeules, meulesPossibles } from '../core/affinage.ts';
import { acheterCave, bonusMeules, coutCave, meulesDisponibles } from '../core/cave.ts';
import type { Etat } from '../core/etat.ts';
import { etoilesTotales } from '../core/etoiles.ts';
import { Decimal, formater } from '../core/nombres.ts';
import { activer, bouton, creer, creerBarre, creerFenetre, ecrire, ETOILE, icone, RUBAN } from './dom.ts';
import { feter } from './fete.ts';
import { ressentir } from './sensations.ts';

interface Liens {
  lireEtat: () => Etat;
  apresAction: () => void;
  annoncer: (message: string) => void;
  /** Appelé après l'affinage : la chaîne entière est à redessiner. */
  apresVente: () => void;
}

const MEULE = '<path d="M3 13v8q0 6 13 6t13-6v-8z" fill="#e58a1f"/><ellipse cx="16" cy="13" rx="13" ry="6.500" fill="#ffc933"/><ellipse cx="16" cy="13" rx="8" ry="3.600" fill="#ffe58a" stroke="none"/><path d="m16 9.500 1 2 2.500.3-1.800 1.500.6 2.200-2.300-1.200-2.300 1.200.6-2.200-1.800-1.500 2.500-.3z" fill="#e2353f" stroke="none"/>';
const LIVRE = '<path d="M5 5h20q2 0 2 2v20H8q-3 0-3-3z" fill="#3d9be0"/><path d="M8 22h19v5H8q-3 0-3-2.500T8 22z" fill="#fff8ea"/><path d="M11 10h11M11 14h8" stroke="#fff" fill="none"/>';
const LAIT = '<path d="M11 3h10v5l4 6v15H7V14l4-6z" fill="#fff"/><path d="M7 17h18v12H7z" fill="#bfe6ff"/><path d="M11 3h10v4H11z" fill="#e2353f"/>';
const TERROIR = '<path d="M2 27 12 9l6 10 4-6 8 14z" fill="#6cbc4f"/><path d="m12 9 4 7-4 2-4-2z" fill="#fff"/><circle cx="24" cy="7" r="4" fill="#ffe14d"/>';

const IMAGES: Record<IdCave, string> = { memoire: LIVRE, selection: LAIT, terroir: TERROIR, renommee: RUBAN };

const DESCRIPTIONS: Record<IdCave, string> = {
  memoire: 'Niveaux d’améliorations d’étoiles gardés après un affinage',
  selection: 'Étoiles gagnées à chaque vente',
  terroir: 'Force des règles de région : neige, marées, éruptions, gravité',
  renommee: 'Étoiles demandées pour ouvrir les régions',
};

const meules = (n: Decimal) => (n.gt(1) ? `${formater(n)} meules affinées` : `${formater(n)} meule affinée`);
const bonus = (n: Decimal) => `+${formater(bonusMeules(n).sub(1).mul(100))} %`;

function texteEffet(id: IdCave, niveau: number): string {
  switch (id) {
    case 'memoire': return `${EFFETS_CAVE.memoire * niveau}`;
    case 'selection': return `+${Math.round(100 * EFFETS_CAVE.selection * niveau)} %`;
    case 'terroir': return `+${Math.round(100 * EFFETS_CAVE.terroir * niveau)} %`;
    case 'renommee': return niveau === 0 ? 'normal' : `−${Math.round(1000 * (1 - EFFETS_CAVE.renommee ** -niveau)) / 10} %`.replace('.', ',');
  }
}

/** Le volet Affinage : remettre toutes les régions à zéro contre des meules, puis garnir la cave. */
export class VoletAffinage {
  readonly element = creer('div');
  private readonly liens: Liens;
  private readonly fenetre = creerFenetre();
  private readonly contenu = creer('div');
  private readonly total = creer('div', 'titre');
  private readonly bonusActuel = creer('div', 'bonus');
  private readonly offre = creer('div', 'titre');
  private readonly suite = creer('div', 'sous');
  private readonly barre = creerBarre();
  private readonly lancer = bouton('simple principal', () => this.demander(), 'Affiner');
  private readonly reserve = creer('p', 'aide');
  private readonly articles: ((etat: Etat) => void)[] = [];

  constructor(liens: Liens) {
    this.liens = liens;
    this.element.append(
      creer('article', 'etape', creer('span', 'visage', icone(MEULE)), creer('div', 'infos', this.total, this.bonusActuel)),
      creer('article', 'etape', creer('div', 'infos', this.offre, this.barre.element, this.suite), this.lancer),
      this.reserve,
      ...CAVE.map((c) => this.creerArticle(c)),
    );
    this.fenetre.append(this.contenu);
  }

  private creerArticle({ id, nom, max }: ConfigCave): HTMLElement {
    const titre = creer('div', 'titre');
    const effet = creer('div', 'sous');
    const prix = creer('span', 'ligne cerne');
    const achat = bouton('achat prix-etoile prix-meule', () => {
      if (!acheterCave(this.liens.lireEtat(), id)) return;
      ressentir('recrue');
      this.liens.annoncer(`${nom} : niveau ${this.liens.lireEtat().cave[id]} !`);
      this.liens.apresAction();
    }, icone(MEULE), prix);
    this.articles.push((etat) => {
      const niveau = etat.cave[id];
      const cout = coutCave(etat, id);
      ecrire(titre, `${nom} · niv. ${niveau}`);
      ecrire(effet, `${texteEffet(id, niveau)}${niveau < max ? ` → ${texteEffet(id, niveau + 1)}` : ' (maximum)'}`);
      ecrire(prix, cout === null ? 'Max' : formater(new Decimal(cout)));
      activer(achat, cout !== null && meulesDisponibles(etat).gte(cout));
    });
    return creer('article', 'etape', creer('span', 'visage', icone(IMAGES[id])), creer('div', 'infos', titre, creer('div', 'bonus', DESCRIPTIONS[id]), effet), achat);
  }

  /** Montre ce qu'on gagne, garde et perd avant de confirmer. */
  private demander(): void {
    const etat = this.liens.lireEtat();
    const gagnees = meulesPossibles(etat);
    if (gagnees.lte(0)) return;
    const liste = (...lignes: string[]) => creer('ul', '', ...lignes.map((l) => creer('li', '', l)));
    const retenus = EFFETS_CAVE.memoire * etat.cave.memoire;
    this.contenu.replaceChildren(
      creer('h2', '', 'Tout affiner ?'),
      creer('p', '', 'Tu fonds toutes tes fromageries en meules affinées et tu repars du Vallon.'),
      creer('h3', 'gagne', 'Tu gagnes'),
      liste(meules(gagnees), `Revenus ${bonus(etat.meules)} → ${bonus(etat.meules.add(gagnees))}, partout et pour toujours`, `${AFFINAGE.lingots} lingots`),
      creer('h3', '', 'Tu gardes'),
      liste('Ta cave et tes meules', 'Tes lingots, tes boosts et tes objectifs',
        ...(retenus > 0 ? [`Jusqu’à ${retenus} niveaux de chaque amélioration d’étoiles`] : [])),
      creer('h3', 'perdu', 'Tu perds'),
      liste('Les fromageries de toutes les régions', `Tes ${formater(etoilesTotales(etat))} étoiles et leur bonus`,
        retenus > 0 ? 'Les autres niveaux achetés avec des étoiles' : 'Les améliorations achetées avec des étoiles'),
      creer('div', 'choix',
        bouton('simple', () => this.fenetre.close(), 'Pas encore'),
        bouton('simple principal', () => this.conclure(), 'Affiner !')),
    );
    this.fenetre.showModal();
    this.fenetre.scrollTop = 0;
  }

  private conclure(): void {
    const gagnees = affiner(this.liens.lireEtat());
    this.fenetre.close();
    if (gagnees.lte(0)) return;
    ressentir('fanfare');
    feter(90);
    this.liens.apresVente();
    this.liens.annoncer(`Affiné ! +${meules(gagnees)}, à dépenser dans l’onglet Prestige`);
  }

  /** Vrai quand on peut affiner, ou agrandir la cave. */
  alerte(etat: Etat): boolean {
    const reserve = meulesDisponibles(etat);
    return meulesPossibles(etat).gt(0) || CAVE.some(({ id }) => reserve.gte(coutCave(etat, id) ?? Infinity));
  }

  actualiser(etat: Etat): void {
    const possibles = meulesPossibles(etat);
    const pret = possibles.gt(0);
    const etoiles = etoilesTotales(etat);
    const but = etoilesPourMeules(pret ? possibles.add(1) : new Decimal(AFFINAGE.k), etat.affinages);
    const depart = pret ? etoilesPourMeules(possibles, etat.affinages) : new Decimal(0);
    ecrire(this.total, meules(etat.meules));
    ecrire(this.bonusActuel, `Revenus ${bonus(etat.meules)} dans toutes les régions. Une meule dépensée garde son bonus.`);
    ecrire(this.offre, pret ? `Affine maintenant : +${formater(possibles)} meules` : 'Échange toutes tes étoiles contre des meules');
    this.barre.remplir(etoiles.sub(depart).div(but.sub(depart)).toNumber());
    ecrire(this.suite, `${pret ? 'Meule suivante' : `${AFFINAGE.k} meules`} à ${formater(but)} étoiles (${formater(etoiles)})`);
    activer(this.lancer, pret);
    ecrire(this.reserve, `À dépenser : ${meules(meulesDisponibles(etat))}`);
    for (const maj of this.articles) maj(etat);
  }
}

export const IMAGES_VOLETS = { vente: ETOILE, affinage: MEULE };
