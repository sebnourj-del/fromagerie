import { describe, expect, it } from 'vitest';
import { ATELIERS } from '../src/config/ateliers.ts';
import { acheter, debloquerAtelier, offre, toucher } from '../src/core/actions.ts';
import { nouvelAtelier, type Etat } from '../src/core/etat.ts';
import { debits } from '../src/core/formules.ts';
import { Decimal } from '../src/core/nombres.ts';
import { deserialiser, serialiser } from '../src/core/sauvegarde.ts';
import { tick } from '../src/core/tick.ts';
import { etatAutomatique as nouvelEtat, poster } from './aides.ts';

function avancer(etat: Etat, secondes: number): void {
  for (let i = 0; i < Math.round(secondes * 10); i++) tick(etat, 0.1);
}

/** Pièces gagnées, stocks, quai et chargements : rien ne doit se perdre en route. */
function valeurTotale(etat: Etat): number {
  const enRoute = etat.gainsPartie.add(etat.quai).add(etat.transport.charge).add(etat.vente.charge);
  return etat.ateliers.reduce((s, a) => s.add(a.stock), enRoute).toNumber();
}

describe('chaîne de production', () => {
  const cas: [string, number[], number, number][] = [
    ['ateliers', [5], 40, 40],
    ['transport', [60, 30, 20], 12, 60],
    ['vente', [60, 30, 20], 60, 12],
  ];
  it.each(cas)('le revenu simulé suit la formule quand « %s » bloque', (goulot, niveaux, transport, vente) => {
    const etat = nouvelEtat();
    etat.ateliers = niveaux.map((niveau) => poster({ ...nouvelAtelier(), niveau }, 'presure'));
    etat.transport.niveau = transport;
    etat.vente.niveau = vente;
    const attendu = debits(etat);
    expect(attendu.goulot).toBe(goulot);
    avancer(etat, 300);
    const avant = etat.gainsPartie;
    avancer(etat, 3000);
    const rapport = etat.gainsPartie.sub(avant).div(3000).div(attendu.revenu).toNumber();
    expect(Math.abs(rapport - 1)).toBeLessThan(0.02);
  });

  it('ne perd ni ne crée de fromage', () => {
    const etat = nouvelEtat();
    avancer(etat, 120);
    expect(valeurTotale(etat)).toBeCloseTo(240, 6);
  });

  it('une étape non automatique ne fait qu’un cycle par appui', () => {
    const etat = nouvelEtat();
    etat.ateliers[0]!.enPoste = null;
    avancer(etat, 10);
    expect(valeurTotale(etat)).toBe(0);
    toucher(etat, 0);
    avancer(etat, 10);
    expect(valeurTotale(etat)).toBeCloseTo(4, 6);
  });
});

describe('achats', () => {
  it('refuse sans argent, sinon paie le prix exact', () => {
    const etat = nouvelEtat();
    expect(acheter(etat, 0, 1)).toBe(false);
    etat.pieces = new Decimal(1000);
    const { cout } = offre(etat, 0, 10);
    expect(acheter(etat, 0, 10)).toBe(true);
    expect(etat.ateliers[0]!.niveau).toBe(11);
    expect(etat.pieces.toNumber()).toBeCloseTo(1000 - cout.toNumber(), 8);
  });

  it('ouvre les ateliers dans l’ordre, puis s’arrête', () => {
    const etat = nouvelEtat();
    expect(debloquerAtelier(etat)).toBe(false);
    etat.pieces = new Decimal('1e60');
    for (let i = 1; i < ATELIERS.length; i++) expect(debloquerAtelier(etat)).toBe(true);
    expect(debloquerAtelier(etat)).toBe(false);
    expect(etat.ateliers).toHaveLength(30);
  });
});

describe('sauvegarde', () => {
  it('redonne exactement la même partie', () => {
    const etat = nouvelEtat();
    etat.pieces = new Decimal('1.5e400');
    avancer(etat, 33.3);
    const copie = deserialiser(serialiser(etat));
    expect(serialiser(copie)).toBe(serialiser(etat));
    avancer(etat, 20);
    avancer(copie, 20);
    expect(serialiser(copie)).toBe(serialiser(etat));
  });

  it.each([
    ['texte illisible', 'bonjour'],
    ['objet vide', '{}'],
    ['version future', serialiser({ ...nouvelEtat(), version: 999 })],
    ['manager inconnu', serialiser(nouvelEtat()).replaceAll('presure', 'intrus')],
    ['niveau négatif', serialiser(nouvelEtat()).replace('"niveau":1', '"niveau":-4')],
    ['pièces non numériques', serialiser(nouvelEtat()).replace('"pieces":"0"', '"pieces":"NaN"')],
  ])('refuse : %s', (_nom, texte) => expect(() => deserialiser(texte)).toThrow());
});
