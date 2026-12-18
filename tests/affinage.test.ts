import { describe, expect, it } from 'vitest';
import { AFFINAGE, EFFETS_CAVE } from '../src/config/affinage.ts';
import { REGIONS } from '../src/config/regions.ts';
import { affinageVisible, affiner, etoilesPourMeules, meulesPossibles, meulesPour, seuilAffinage } from '../src/core/affinage.ts';
import { acheterCave, coutCave, meulesDisponibles } from '../src/core/cave.ts';
import { nouvelEtat, type Etat } from '../src/core/etat.ts';
import { debits } from '../src/core/formules.ts';
import { Decimal } from '../src/core/nombres.ts';
import { etoilesPossibles, gainsPourEtoiles } from '../src/core/prestige.ts';
import { etoilesRequises, regionOuverte, voyager } from '../src/core/regions.ts';
import { cadenceEruption, neigeMax, prixMaree } from '../src/core/regles.ts';
import { deserialiser, serialiser } from '../src/core/sauvegarde.ts';
import { etatAutomatique } from './aides.ts';

const { k, seuil, hausse, bonusParMeule, lingots } = AFFINAGE;
const pret = (): Etat => Object.assign(etatAutomatique(), { etoiles: new Decimal(seuil), prestiges: 12 });
const riche = (): Etat => Object.assign(etatAutomatique(), { meules: new Decimal(1e6) });

describe('meules affinées', () => {
  it('rien sous le seuil, k au seuil, et un seuil qui monte à chaque affinage', () => {
    expect(meulesPour(new Decimal(seuil - 1), 0).toNumber()).toBe(0);
    expect(meulesPour(new Decimal(seuil), 0).toNumber()).toBe(k);
    expect(meulesPour(new Decimal(seuil * 4), 0).toNumber()).toBe(2 * k);
    expect(seuilAffinage(2).toNumber()).toBe(seuil * hausse ** 2);
    expect(meulesPour(new Decimal(seuil * 4), 1).toNumber()).toBe(0);
  });

  it('la formule inverse tombe juste', () => {
    for (let n = k; n < 200; n++) {
      const etoiles = etoilesPourMeules(new Decimal(n), 1);
      expect(meulesPour(etoiles, 1).toNumber()).toBe(n);
      if (n > k) expect(meulesPour(etoiles.sub(1), 1).toNumber()).toBe(n - 1);
    }
  });

  it('compte les étoiles de toutes les régions', () => {
    const etat = pret();
    voyager(etat, 'montagne', 1);
    expect(etat.etoiles.toNumber()).toBe(0);
    expect(meulesPossibles(etat).toNumber()).toBe(k);
  });

  it('chaque meule augmente les revenus, même dépensée', () => {
    const etat = etatAutomatique();
    const avant = debits(etat).revenu;
    etat.meules = new Decimal(20);
    const attendu = 1 + 20 * bonusParMeule;
    expect(debits(etat).revenu.div(avant).toNumber()).toBeCloseTo(attendu, 10);
    expect(acheterCave(etat, 'memoire')).toBe(true);
    expect(meulesDisponibles(etat).toNumber()).toBeLessThan(20);
    expect(debits(etat).revenu.div(avant).toNumber()).toBeCloseTo(attendu, 10);
  });
});

describe('affiner', () => {
  it('refuse sous le seuil et reste caché en début de partie', () => {
    const etat = etatAutomatique();
    expect(affiner(etat).toNumber()).toBe(0);
    expect(etat.affinages).toBe(0);
    expect(affinageVisible(etat)).toBe(false);
    expect(affinageVisible(pret())).toBe(true);
  });

  it('efface les régions et les étoiles, garde le reste', () => {
    const etat = pret();
    voyager(etat, 'lune', 1);
    Object.assign(etat, { lingots: 7, boost: 60, neige: 4, etoilesDepensees: new Decimal(300), recrutementsTotal: 9 });
    etat.ameliorations.ventes = 5;
    expect(affiner(etat).toNumber()).toBe(k);
    const neuf = nouvelEtat();
    for (const cle of ['pieces', 'gainsPartie', 'ateliers', 'transport', 'quai', 'vente', 'etoiles', 'etoilesDepensees', 'ameliorations', 'ailleurs', 'region'] as const) expect(etat[cle]).toEqual(neuf[cle]);
    expect(etat).toMatchObject({ lingots: 7 + lingots, boost: 60, neige: 0, recrutementsTotal: 9, prestiges: 12, affinages: 1 });
    expect(affinageVisible(etat)).toBe(true);
    expect(serialiser(deserialiser(serialiser(etat)))).toBe(serialiser(etat));
  });
});

describe('cave', () => {
  it('se paie en meules et s’arrête au maximum', () => {
    expect(acheterCave(nouvelEtat(), 'selection')).toBe(false);
    const etat = riche();
    let achats = 0;
    while (acheterCave(etat, 'renommee')) achats++;
    expect(achats).toBe(5);
    expect(coutCave(etat, 'renommee')).toBeNull();
  });

  it('les recettes retenues gardent des niveaux', () => {
    const etat = Object.assign(pret(), { meules: new Decimal(100) });
    Object.assign(etat.ameliorations, { ventes: 9, horsLigne: 1 });
    acheterCave(etat, 'memoire');
    affiner(etat);
    expect(etat.ameliorations).toMatchObject({ ventes: EFFETS_CAVE.memoire, horsLigne: 1, prix: 0 });
  });

  it('le lait d’exception donne plus d’étoiles, formule inverse comprise', () => {
    const etat = riche();
    etat.gainsPartie = new Decimal(REGIONS[0]!.seuil * 100);
    const avant = etoilesPossibles(etat).toNumber();
    for (let i = 0; i < 5; i++) acheterCave(etat, 'selection');
    expect(etoilesPossibles(etat).toNumber()).toBe(Math.floor(avant * (1 + 5 * EFFETS_CAVE.selection)));
    etat.gainsPartie = gainsPourEtoiles(new Decimal(40), etat);
    expect(etoilesPossibles(etat).toNumber()).toBe(40);
  });

  it('la renommée ouvre les régions plus tôt et le terroir renforce leurs règles', () => {
    const etat = riche();
    const requis = etoilesRequises(etat, 'mer');
    const [neige, maree, eruption] = [neigeMax(etat), prixMaree(etat), cadenceEruption(etat)];
    acheterCave(etat, 'renommee');
    acheterCave(etat, 'terroir');
    expect(etoilesRequises(etat, 'mer')).toBe(Math.ceil(requis / EFFETS_CAVE.renommee));
    etat.etoiles = new Decimal(etoilesRequises(etat, 'mer'));
    expect(regionOuverte(etat, 'mer')).toBe(true);
    expect(neigeMax(etat)).toBeGreaterThan(neige);
    expect(prixMaree(etat)).toBeGreaterThan(maree);
    expect(cadenceEruption(etat)).toBeGreaterThan(eruption);
  });

  it('une sauvegarde v7 est reprise sans meule, et une cave impossible est refusée', () => {
    const { affinages: _a, meules: _m, meulesDepensees: _d, cave: _c, collection: _co, defis: _de, ...v7 } = pret();
    expect(deserialiser(JSON.stringify({ ...v7, version: 7 }))).toMatchObject({ version: 9, affinages: 0, cave: nouvelEtat().cave });
    const faux = riche();
    faux.cave.renommee = 99;
    expect(() => deserialiser(serialiser(faux))).toThrow();
  });
});
