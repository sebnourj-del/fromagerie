import { describe, expect, it } from 'vitest';
import { EFFETS_ETOILES } from '../src/config/prestige.ts';
import { REGIONS } from '../src/config/regions.ts';
import { debloquerAtelier, offre } from '../src/core/actions.ts';
import { nouvelEtat } from '../src/core/etat.ts';
import { acheterAmelioration, coutAmelioration, etoilesDisponibles } from '../src/core/etoiles.ts';
import { debits } from '../src/core/formules.ts';
import { payerAbsence } from '../src/core/horsLigne.ts';
import { Decimal } from '../src/core/nombres.ts';
import { etoilesPossibles, gainsPourEtoiles, vendreFromagerie } from '../src/core/prestige.ts';
import { deserialiser, serialiser } from '../src/core/sauvegarde.ts';
import { tick } from '../src/core/tick.ts';
import { etatAutomatique } from './aides.ts';

const { k, seuil } = REGIONS[0]!;
const etoilesAuVallon = (gainsPartie: Decimal) => etoilesPossibles({ gainsPartie, region: 'vallon', cave: nouvelEtat().cave });

describe('étoiles', () => {
  it('suit floor(k × sqrt(gains / seuil)), rien sous le seuil', () => {
    expect(etoilesAuVallon(new Decimal(seuil * 0.999)).toNumber()).toBe(0);
    expect(etoilesAuVallon(new Decimal(seuil)).toNumber()).toBe(k);
    expect(etoilesAuVallon(new Decimal(seuil * 10)).toNumber()).toBe(Math.floor(k * Math.sqrt(10)));
  });

  it('la formule inverse tombe juste', () => {
    for (let n = k; n < 300; n++) {
      const gains = gainsPourEtoiles(new Decimal(n), nouvelEtat());
      expect(etoilesAuVallon(gains).toNumber()).toBe(n);
      if (n > k) expect(etoilesAuVallon(gains.mul(0.9999)).toNumber()).toBe(n - 1);
    }
  });

  it('chaque étoile ajoute son bonus aux ventes, même dépensée', () => {
    const etat = etatAutomatique();
    const avant = debits(etat).revenu;
    etat.etoiles = new Decimal(20);
    const attendu = 1 + 20 * (REGIONS[0]!.bonus / k);
    expect(debits(etat).revenu.div(avant).toNumber()).toBeCloseTo(attendu, 10);
    expect(acheterAmelioration(etat, 'horsLigne')).toBe(true);
    expect(etoilesDisponibles(etat).toNumber()).toBeLessThan(20);
    expect(debits(etat).revenu.div(avant).toNumber()).toBeCloseTo(attendu, 10);
    for (let i = 0; i < 40000; i++) tick(etat, 0.1);
    expect(etat.gainsPartie.div(4000).div(avant).toNumber()).toBeCloseTo(attendu, 1);
  });
});

describe('vente de la fromagerie', () => {
  it('refuse sous le seuil', () => {
    const etat = etatAutomatique();
    etat.pieces = new Decimal(5);
    expect(vendreFromagerie(etat).toNumber()).toBe(0);
    expect(etat.pieces.toNumber()).toBe(5);
    expect(etat.prestiges).toBe(0);
  });

  it('remet la partie à zéro et garde le reste', () => {
    const etat = etatAutomatique();
    Object.assign(etat, { gainsPartie: new Decimal(seuil * 4), pieces: new Decimal(1e9), lingots: 42, boost: 100, objectifs: [7, 8, 9], prochainObjectif: 10, recrutementsTotal: 6 });
    etat.ateliers[0]!.niveau = 80;
    expect(vendreFromagerie(etat).toNumber()).toBe(2 * k);
    const neuf = nouvelEtat();
    for (const cle of ['pieces', 'gainsPartie', 'ateliers', 'transport', 'quai', 'vente'] as const) expect(etat[cle]).toEqual(neuf[cle]);
    expect(etat).toMatchObject({ lingots: 42, boost: 100, objectifs: [7, 8, 9], recrutementsTotal: 6, prestiges: 1 });
    expect(serialiser(deserialiser(serialiser(etat)))).toBe(serialiser(etat));
  });
});

describe('améliorations d’étoiles', () => {
  const riche = () => Object.assign(etatAutomatique(), { etoiles: new Decimal(1e6) });

  it('se paient, coûtent de plus en plus cher et s’arrêtent au maximum', () => {
    expect(acheterAmelioration(nouvelEtat(), 'ventes')).toBe(false);
    const etat = riche();
    let precedent = 0;
    for (let n = 0; n < 5; n++) {
      const cout = coutAmelioration(etat, 'horsLigne')!;
      expect(cout).toBeGreaterThan(precedent);
      precedent = cout;
      expect(acheterAmelioration(etat, 'horsLigne')).toBe(true);
    }
    expect(coutAmelioration(etat, 'horsLigne')).toBeNull();
    expect(acheterAmelioration(etat, 'horsLigne')).toBe(false);
    expect(payerAbsence(etat, 30 * 3600).comptees).toBe(24 * 3600);
  });

  it('les fournisseurs baissent les prix', () => {
    const etat = riche();
    const avant = offre(etat, 0, 10).cout;
    acheterAmelioration(etat, 'prix');
    expect(avant.div(offre(etat, 0, 10).cout).toNumber()).toBeCloseTo(1 + EFFETS_ETOILES.prix, 10);
  });

  it('l’équipe et la caisse de départ servent après la vente', () => {
    const etat = riche();
    for (let i = 0; i < 4; i++) acheterAmelioration(etat, 'equipe');
    acheterAmelioration(etat, 'caisse');
    etat.gainsPartie = new Decimal(seuil);
    vendreFromagerie(etat);
    expect(etat.pieces.toNumber()).toBe(EFFETS_ETOILES.caisse.base);
    expect([etat.transport.enPoste, etat.vente.enPoste, etat.ateliers[0]!.enPoste]).toEqual(['poulie', 'cageot', 'caillette']);
    etat.pieces = new Decimal(1e9);
    debloquerAtelier(etat);
    debloquerAtelier(etat);
    expect(etat.ateliers.map((a) => a.enPoste)).toEqual(['caillette', 'caillette', null]);
  });
});

describe('migration v3', () => {
  it('compte les recrutements déjà faits, sans étoile', () => {
    const { recrutementsTotal, etoiles, etoilesDepensees, prestiges, ameliorations, ...v3 } = etatAutomatique();
    v3.vente.recrutements = 3;
    v3.ateliers[0]!.recrutements = 2;
    const etat = deserialiser(JSON.stringify({ ...v3, version: 3 }));
    expect(etat.recrutementsTotal).toBe(5);
    expect(etat).toMatchObject({ etoiles, etoilesDepensees, prestiges, ameliorations });
    expect(recrutementsTotal).toBe(0);
  });
});
