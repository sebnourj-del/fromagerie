import { expect, it } from 'vitest';
import { Decimal, formater, formaterDuree } from '../src/core/nombres.ts';

it('passe à l’unité suivante sans écrire « 1000 K » ni « 60 min »', () => {
  expect(formater(new Decimal(999.9999999))).toBe('1 K');
  expect(formater(new Decimal('9.999999999999e5'))).toBe('1 M');
  expect(formater(new Decimal(999_900))).toBe('999,9 K');
  expect(formaterDuree(59 * 60)).toBe('59 min');
  expect(formaterDuree(59 * 60 + 1)).toBe('1 h');
  expect(formaterDuree(23 * 3600 + 1)).toBe('1 j');
});
