import { describe, expect, it } from 'vitest';
import { REGIONS } from '../src/config/regions.ts';
import type { Etat } from '../src/core/etat.ts';
import { acheterAmelioration, etoilesDisponibles, etoilesTotales } from '../src/core/etoiles.ts';
import { debits } from '../src/core/formules.ts';
import { activerCapacite } from '../src/core/managers.ts';
import { Decimal } from '../src/core/nombres.ts';
import { etoilesPossibles, vendreFromagerie } from '../src/core/prestige.ts';
import { attenteDe, oublierAbsences, regionOuverte, regionsInstallees, voyager } from '../src/core/regions.ts';
import { deserialiser, serialiser } from '../src/core/sauvegarde.ts';
import { etatAutomatique } from './aides.ts';

const HEURE = 3600;
const T0 = 1e12;

function voyageur(etoiles = 100): Etat {
  return Object.assign(etatAutomatique(), { etoiles: new Decimal(etoiles), prestiges: 1, pieces: new Decimal(777) });
}

describe('régions', () => {
  it('s’ouvrent avec les étoiles gagnées en tout, même dépensées', () => {
    const etat = voyageur(REGIONS[1]!.etoilesRequises);
    expect(regionOuverte(etat, 'montagne')).toBe(true);
    expect(regionOuverte(etat, 'mer')).toBe(false);
    expect(voyager(etat, 'mer', T0)).toBeNull();
    expect(voyager(etat, 'vallon', T0)).toBeNull();
    acheterAmelioration(etat, 'equipe');
    expect(regionOuverte(etat, 'montagne')).toBe(true);
  });

  it('chaque région a sa fromagerie ; lingots et boutique sont partagés', () => {
    const etat = voyageur();
    etat.lingots = 9;
    acheterAmelioration(etat, 'caisse');
    for (let i = 0; i < 2; i++) acheterAmelioration(etat, 'equipe');
    expect(voyager(etat, 'montagne', T0)?.toNumber()).toBe(0);
    expect(etat).toMatchObject({ region: 'montagne', lingots: 9 });
    expect(etat.pieces.toNumber()).toBe(500);
    expect(etat.etoiles.toNumber()).toBe(0);
    expect(etat.transport.enPoste).toBe('poulie');
    expect(regionsInstallees(etat)).toBe(2);
    expect(etoilesTotales(etat).toNumber()).toBe(100);
    expect(etoilesDisponibles(etat).toNumber()).toBe(100 - etat.etoilesDepensees.toNumber());
  });

  it('multiplient les revenus', () => {
    const etat = voyageur(0);
    const base = debits(etat).revenu;
    for (const { id, multiplicateur } of REGIONS) {
      expect(debits({ ...etat, region: id }).revenu.div(base).toNumber()).toBeCloseTo(multiplicateur, 8);
    }
  });

  it('une première vente donne le bonus prévu par la région', () => {
    for (const { id, k, seuil, multiplicateur, bonus } of REGIONS) {
      const etat = Object.assign(voyageur(0), { region: id, gainsPartie: new Decimal(seuil) });
      const avant = debits(etatAutomatique()).revenu.mul(multiplicateur);
      expect(etoilesPossibles(etat).toNumber()).toBe(k);
      vendreFromagerie(etat);
      const apres = debits(Object.assign(etatAutomatique(), { region: id, etoiles: etat.etoiles })).revenu;
      expect(apres.div(avant).toNumber()).toBeCloseTo(1 + bonus, 8);
    }
  });

  it('produisent en arrière-plan jusqu’au plafond, une seule fois', () => {
    const etat = voyageur();
    const { revenu } = debits(etat);
    voyager(etat, 'montagne', T0);
    etat.boost = 1e6;
    const uneHeure = attenteDe(etat, 'vallon', T0 + HEURE * 1000)!;
    expect(uneHeure.gains.div(revenu).toNumber()).toBeCloseTo(HEURE, 6);
    expect(uneHeure.pleine).toBe(false);
    const dixHeures = attenteDe(etat, 'vallon', T0 + 10 * HEURE * 1000)!;
    expect(dixHeures.gains.div(revenu).toNumber()).toBeCloseTo(2 * HEURE, 6);
    expect(dixHeures.pleine).toBe(true);
    expect(attenteDe(etat, 'vallon', T0 - 5000)!.gains.toNumber()).toBe(0);
    const gains = voyager(etat, 'vallon', T0 + HEURE * 1000)!;
    expect(etat.pieces.toNumber()).toBeCloseTo(777 + gains.toNumber(), 6);
    expect(etat.gainsPartie.eq(gains)).toBe(true);
    expect(attenteDe(etat, 'vallon', T0 + 9e9)).toBeNull();
    voyager(etat, 'montagne', T0 + HEURE * 1000);
    expect(voyager(etat, 'vallon', T0 + HEURE * 1000)?.toNumber()).toBe(0);
  });

  it('les capacités se rechargent pendant l’absence, les minuteries communes non', () => {
    const etat = voyageur();
    activerCapacite(etat, 0);
    etat.rechargeDoubler = 500;
    voyager(etat, 'montagne', T0);
    voyager(etat, 'vallon', T0 + HEURE * 1000);
    expect(etat.ateliers[0]!.recrues[0]).toMatchObject({ effet: 0, recharge: 0 });
    expect(etat.rechargeDoubler).toBe(500);
  });

  it('vendre ne touche que la région affichée', () => {
    const etat = voyageur();
    voyager(etat, 'montagne', T0);
    etat.gainsPartie = new Decimal(REGIONS[1]!.seuil);
    const avant = JSON.stringify(etat.ailleurs);
    expect(vendreFromagerie(etat).toNumber()).toBe(REGIONS[1]!.k);
    expect(JSON.stringify(etat.ailleurs)).toBe(avant);
    expect(etoilesTotales(etat).toNumber()).toBe(100 + REGIONS[1]!.k);
  });

  it('se sauvegardent, et un import ne rapporte pas d’absence', () => {
    const etat = voyageur();
    voyager(etat, 'montagne', T0);
    const copie = deserialiser(serialiser(etat));
    expect(serialiser(copie)).toBe(serialiser(etat));
    oublierAbsences(copie, T0 + 1e7);
    expect(attenteDe(copie, 'vallon', T0 + 1e7)!.gains.toNumber()).toBe(0);
    const { ailleurs } = etat;
    for (const faux of [{ region: 'atlantide' }, { region: 'vallon' }, { ailleurs: { ...ailleurs, enfer: ailleurs.vallon } }, { ailleurs: { vallon: {} } }]) {
      expect(() => deserialiser(serialiser({ ...etat, ...faux } as Etat))).toThrow();
    }
  });
});
