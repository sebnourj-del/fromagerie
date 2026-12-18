import { expect, it } from 'vitest';
import { PRIX_LINGOTS } from '../src/config/boosts.ts';
import { acheterBoost, boostConseille } from '../src/core/boosts.ts';
import { nouvelEtat } from '../src/core/etat.ts';

it('un boost est conseillé seulement quand les lingots dorment', () => {
  const etat = nouvelEtat();
  etat.lingots = PRIX_LINGOTS.boost - 1;
  expect(boostConseille(etat)).toBe(false);
  etat.lingots = 2 * PRIX_LINGOTS.boost;
  expect(boostConseille(etat)).toBe(true);
  acheterBoost(etat);
  expect(boostConseille(etat)).toBe(false);
});
