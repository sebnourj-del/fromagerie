import { describe, expect, it } from 'vitest';
import { acheter, toucher } from '../src/core/actions.ts';
import { nouvelEtat } from '../src/core/etat.ts';
import { recruter } from '../src/core/managers.ts';
import { deserialiser, serialiser } from '../src/core/sauvegarde.ts';
import { tick } from '../src/core/tick.ts';
import { avancerTutoriel, ETAPES_TUTORIEL, passerTutoriel, tutorielEnCours } from '../src/core/tutoriel.ts';

describe('tutoriel', () => {
  it('suit un vrai début de partie, en cinq étapes au plus', () => {
    expect(ETAPES_TUTORIEL).toBeLessThanOrEqual(5);
    const etat = nouvelEtat();
    const apres = (secondes: number) => {
      for (let i = 0; i < secondes * 10; i++) tick(etat, 0.1);
      avancerTutoriel(etat);
      return etat.tutoriel;
    };
    expect(apres(5)).toBe(0);
    toucher(etat, 0);
    expect(apres(3)).toBe(1);
    toucher(etat, 'transport');
    expect(apres(10)).toBe(2);
    toucher(etat, 'vente');
    expect(apres(10)).toBe(3);
    etat.pieces = etat.pieces.add(1000);
    acheter(etat, 0, 1);
    expect(apres(0)).toBe(4);
    recruter(etat, 0, 'caillette');
    expect(apres(0)).toBe(ETAPES_TUTORIEL);
    expect(tutorielEnCours(etat)).toBe(false);
  });

  it('se passe d’un coup, et reste passé après une sauvegarde', () => {
    const etat = nouvelEtat();
    passerTutoriel(etat);
    expect(tutorielEnCours(deserialiser(serialiser(etat)))).toBe(false);
    expect(() => deserialiser(serialiser({ ...etat, tutoriel: 99 }))).toThrow();
  });

  it('ne se montre pas aux parties v5 déjà lancées', () => {
    const { tutoriel: _, ...v5 } = nouvelEtat();
    expect(tutorielEnCours(deserialiser(JSON.stringify({ ...v5, version: 5 })))).toBe(true);
    expect(tutorielEnCours(deserialiser(JSON.stringify({ ...v5, version: 5, gainsPartie: '12' })))).toBe(false);
    expect(tutorielEnCours(deserialiser(JSON.stringify({ ...v5, version: 5, prestiges: 1 })))).toBe(false);
  });
});
