import { describe, expect, it } from 'vitest';
import { ATELIERS } from '../src/config/ateliers.ts';
import { TRANSPORT, VENTE } from '../src/config/navettes.ts';
import { nouvelEtat } from '../src/core/etat.ts';
import { coutCumule, debitNavette, debits, niveauxAchetables } from '../src/core/formules.ts';
import { Decimal, formater, formaterDuree, formaterPrix } from '../src/core/nombres.ts';

const prix = { coutBase: 8, facteurCout: 1.1 };

describe('coûts', () => {
  it('la somme géométrique vaut la somme niveau par niveau', () => {
    let somme = 0;
    for (let i = 0; i < 100; i++) somme += 8 * 1.1 ** (7 + i);
    expect(coutCumule(prix, 7, 100).toNumber() / somme).toBeCloseTo(1, 10);
  });

  it('MAX achète exactement ce qui est possible', () => {
    for (const pieces of [0, 8.7, 8.81, 9, 1234, 5e7, 1e30]) {
      for (const niveau of [1, 25, 300]) {
        const k = niveauxAchetables(prix, niveau, new Decimal(pieces));
        if (k > 0) expect(coutCumule(prix, niveau, k).lte(pieces)).toBe(true);
        expect(coutCumule(prix, niveau, k + 1).gt(pieces)).toBe(true);
      }
    }
  });

  it('MAX tombe juste quand on a pile la somme', () => {
    for (let k = 1; k <= 200; k++) expect(niveauxAchetables(prix, 3, coutCumule(prix, 3, k))).toBe(k);
  });

  it('tient au-delà de 1e308', () => {
    const k = niveauxAchetables(prix, 1, new Decimal('1e500'));
    expect(coutCumule(prix, 1, k).lte('1e500')).toBe(true);
    expect(coutCumule(prix, 1, k + 1).gt('1e500')).toBe(true);
  });

  it('les facteurs restent entre 1,07 et 1,15', () => {
    for (const c of [...ATELIERS, TRANSPORT, VENTE]) {
      expect(c.facteurCout).toBeGreaterThanOrEqual(1.07);
      expect(c.facteurCout).toBeLessThanOrEqual(1.15);
    }
  });
});

describe('débits', () => {
  it('suit la formule N × C / (2 × distance / vitesse + C / chargement)', () => {
    const config = { ...TRANSPORT, capaciteBase: 20, chargementBase: 10, travailleurs: 3, vitesse: 2 };
    expect(debitNavette(config, 1, 4).toNumber()).toBeCloseTo(60 / (4 + 2), 10);
  });

  it('le revenu est le minimum des trois, et le goulot le désigne', () => {
    const etat = nouvelEtat();
    etat.transport.niveau = 60;
    etat.vente.niveau = 60;
    expect(debits(etat).goulot).toBe('ateliers');
    etat.ateliers[0]!.niveau = 1000;
    etat.vente.niveau = 1;
    const d = debits(etat);
    expect(d.goulot).toBe('vente');
    expect(d.revenu.eq(d.vente)).toBe(true);
  });
});

describe('affichage des nombres', () => {
  it.each([
    [0, '0'], [2.5, '2,5'], [12.9, '12'], [999, '999'], [1234, '1,2 K'], [3.4e6, '3,4 M'], [5.6e9, '5,6 Md'],
    [999999, '999,9 K'], [1e12, '1 aa'], [1e15, '1 ab'],
  ])('%d → %s', (n, attendu) => expect(formater(new Decimal(n))).toBe(attendu));

  it('continue après zz', () => {
    expect(formater(new Decimal(`1e${3 * (4 + 25)}`))).toBe('1 az');
    expect(formater(new Decimal(`1e${3 * (4 + 26)}`))).toBe('1 ba');
    expect(formater(new Decimal(`1e${3 * (4 + 676)}`))).toBe('1 aaa');
  });

  it('arrondit les prix vers le haut', () => {
    expect(formaterPrix(new Decimal(8.8))).toBe('9');
    expect(formaterPrix(new Decimal(1201))).toBe('1,3 K');
    expect(formaterPrix(new Decimal(1200))).toBe('1,2 K');
    expect(formaterPrix(new Decimal(999999))).toBe('1 M');
  });

  it('affiche les durées', () => {
    expect(formaterDuree(0.2)).toBe('1 s');
    expect(formaterDuree(90)).toBe('2 min');
    expect(formaterDuree(Infinity)).toBe('très longtemps');
  });
});
