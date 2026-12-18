import { expect, it } from 'vitest';
import { tick } from '../src/core/tick.ts';
import { Glissement } from '../src/ui/mouvement.ts';
import { etatAutomatique } from './aides.ts';

it('entre deux calculs, la cabine et la camionnette glissent sans sauter', () => {
  const etat = etatAutomatique();
  const glissement = new Glissement(etat);
  let avant = glissement.a(0);
  let positions = 0;
  for (let i = 0; i < 600; i++) {
    tick(etat, 0.1);
    glissement.noter(etat);
    for (const part of [0, 0.2, 0.4, 0.6, 0.8]) {
      const apres = glissement.a(part);
      expect(Math.abs(apres.cabine - avant.cabine)).toBeLessThan(0.05);
      expect(Math.abs(apres.camionnette - avant.camionnette)).toBeLessThan(0.05);
      if (apres.cabine !== avant.cabine) positions++;
      avant = apres;
    }
  }
  expect(positions).toBeGreaterThan(500);
});

it('la barre d’une fournée finit avant de repartir de zéro', () => {
  const etat = etatAutomatique();
  etat.ateliers[0]!.progression = 0.9;
  const glissement = new Glissement(etat);
  etat.ateliers[0]!.progression = 0.1;
  glissement.noter(etat);
  expect(glissement.a(0.25).fournees[0]).toBeCloseTo(0.95, 10);
  expect(glissement.a(0.75).fournees[0]).toBeCloseTo(0.05, 10);
});
